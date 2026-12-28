package pulse;

import static pulse.Pulse.check;
import static pulse.Pulse.now;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.*;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
public class Operations {
  private final JdbcTemplate db;
  private final ObjectMapper mapper;
  private final Pulse fleet;

  public Operations(JdbcTemplate db, ObjectMapper mapper, Pulse fleet) {
    this.db = db;
    this.mapper = mapper;
    this.fleet = fleet;
  }

  private JsonNode json(String sql, Object... args) throws Exception {
    return mapper.readTree(db.queryForObject(sql, String.class, args));
  }

  @GetMapping("/timeline/{id}")
  public JsonNode timeline(@PathVariable String id, @RequestParam long from, @RequestParam long to)
      throws Exception {
    check(from > 0 && to > from && to - from <= 86400);
    // Same UTC second for both streams. Missing measurements stay null.
    return json(
        """
        with span as (select ?::text id,?::bigint lo,?::bigint hi),
        ordered as (select s.ts,
          (jsonb_agg(payload) filter(where kind='gps'))->0 gps,
          (jsonb_agg(payload) filter(where kind='engine'))->0 engine
          from samples s join span using(id)
          where not late and ts between lo and hi group by s.ts),
        events as (
          select a.ts,a.seq,'ticket' kind,a.num,a.action,a.actor,a.note from audit a
          join tickets t using(num) join span using(id) where a.ts between lo and hi
          union all
          select c.ts,c.seq,'control',null,c.action,'Simulator',c.scenario||' · seed '||c.seed
          from controls c join span using(id) where c.ts between lo and hi)
        select json_build_object(
          'samples',coalesce((select json_agg(o order by ts) from ordered o),'[]'),
          'prior',(select payload from samples s join span using(id) where not late and kind='gps'
            and ts<lo order by ts desc limit 1),
          'events',coalesce((select json_agg(e order by ts,kind,seq) from events e),'[]'),
          'asof',extract(epoch from now())::bigint)::text
        """,
        TruckIds.device(id),
        from,
        to);
  }

  @GetMapping("/quality")
  public List<Map<String, Object>> quality() {
    return TruckIds.report(db.queryForList(
        """
        select f.id,k.kind,coalesce(d.duplicate_count,0) duplicates,coalesce(d.late_count,0) late,
          greatest(0,30-count(s.ts)) missing
        from fleet f cross join (values ('gps'),('engine')) k(kind)
        left join deliveries d on d.id=f.id and d.kind=k.kind
        left join samples s on s.id=f.id and s.kind=k.kind and not s.late
          and s.ts>floor(extract(epoch from now()))::bigint-60
        where f.seeded group by f.id,k.kind,d.duplicate_count,d.late_count order by f.id,k.kind
        """));
  }

  @GetMapping("/efficiency")
  public List<Map<String, Object>> efficiency(
      @RequestParam long from, @RequestParam long to, @RequestParam(defaultValue = "") String id) {
    check(from > 0 && to > from && to - from <= 86400);
    id = TruckIds.device(id);
    // Use the simulators' actual paired readings. Never integrate across
    // missing fixes or assume a zero burn rate for legacy samples.
    return TruckIds.report(db.queryForList(
        """
with pairs as (
  select id,ts,
  max((payload->>'speed')::float8) speed,
  max((payload->>'fuel')::float8) fuel,
  max((payload->>'rpm')::float8) rpm
  from samples where not late and ts>=? and ts<? and (?='' or id=?)
  group by id,ts),
intervals as (
  select *,lead(ts) over w-ts as dt,lead(speed) over w as next_speed
  from pairs window w as (partition by id order by ts))
select f.id,f.route,min(ts) first_ts,max(ts) last_ts,count(ts) samples,
  count(*) filter(where ts is not null and (speed is null or rpm is null or fuel is null or dt>4)) incomplete,
  sum(speed*dt/3600) filter(where dt<=4 and next_speed is not null) km,
  sum(fuel*dt/3600) filter(where dt<=4 and speed is not null and next_speed is not null) litres,
  coalesce(sum(dt) filter(where dt<=4 and speed<1 and rpm>0 and next_speed is not null),0) idle,
  count(*) filter(where dt<=4 and (speed-next_speed)/3.6/dt>=3) brakes
from fleet f left join intervals using(id)
where seeded and (?='' or f.id=?) group by f.id order by f.id
""",
        from,
        to,
        id,
        id,
        id,
        id));
  }

  record Visit(String id, String technician, int bay, long starts, Map<Integer, Integer> tasks) {}

  @PostMapping("/visits")
  @Transactional
  public int book(@RequestBody Visit visit) {
    check(
        visit.technician != null && !visit.technician.isBlank() && visit.technician.length() < 80);
    check(visit.tasks != null && !visit.tasks.isEmpty() && visit.tasks.size() <= 12);
    check(
        visit.starts >= now()
            && visit.starts < now() + 366L * 86400
            && visit.bay >= 1
            && visit.bay <= 24);
    String device = TruckIds.device(visit.id);
    fleet.lock(device);
    int minutes = 0;
    for (Integer n : visit.tasks.values()) {
      check(n != null && n >= 5 && n <= 480);
      minutes += n;
    }
    long ends = visit.starts + minutes * 60L;
    var conflict = new ResponseStatusException(HttpStatus.CONFLICT, "Workshop slot unavailable");
    // Serialize proposals so a technician or truck cannot be double booked.
    db.execute("lock table visits in share row exclusive mode");
    if (Boolean.TRUE.equals(
        db.queryForObject(
            """
            select exists(select from visits where starts<? and ends>? and
            (bay=? or id=? or lower(technician)=lower(?)))
            """,
            Boolean.class,
            ends,
            visit.starts,
            visit.bay,
            device,
            visit.technician.strip()))) throw conflict;
    try {
      int num =
          db.queryForObject(
              """
              insert into visits(id,bay,technician,starts,ends) values(?,?,?,?,?) returning num
              """,
              Integer.class,
              device,
              visit.bay,
              visit.technician.strip(),
              visit.starts,
              ends);
      for (var entry : visit.tasks.entrySet()) {
        int ticket = entry.getKey();
        var rows =
            db.queryForList(
                """
                select * from tickets where id=? and num=? and status not in ('Closed','Resolved')
                for update
                """,
                device,
                ticket);
        check(!rows.isEmpty());
        if (Boolean.TRUE.equals(
            db.queryForObject(
                """
                select exists(select from visit_tasks t join visits v on v.num=t.visit
                 where ticket=? and v.ends>?)
                """,
                Boolean.class,
                ticket,
                now()))) throw conflict;
        db.update("insert into visit_tasks values(?,?,?)", num, ticket, entry.getValue());
        if ("Open".equals(rows.getFirst().get("status")))
          fleet.log(ticket, "Dispatcher", "Acknowledged", "Workshop intake");
        db.update(
            """
            update tickets set owner=?,updated=?,status=case when status='In progress'
            then status else 'Assigned' end where num=?
            """,
            visit.technician.strip(),
            now(),
            ticket);
        fleet.log(
            ticket,
            "Dispatcher",
            "Visit booked",
            visit.technician.strip()
                + " · visit #"
                + num
                + " · bay "
                + visit.bay
                + " · "
                + entry.getValue()
                + " min");
      }
      fleet.refresh();
      return num;
    } catch (DataIntegrityViolationException e) {
      throw conflict;
    }
  }
}
