package pulse;

import com.fasterxml.jackson.databind.*;
import java.time.*;
import java.util.*;
import java.util.concurrent.CopyOnWriteArraySet;
import java.util.concurrent.atomic.AtomicBoolean;
import org.springframework.boot.*;
import org.springframework.boot.autoconfigure.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.socket.*;
import org.springframework.web.socket.config.annotation.*;
import org.springframework.web.socket.handler.TextWebSocketHandler;

@SpringBootApplication
@EnableScheduling
@EnableWebSocket
@RestController
public class Pulse extends TextWebSocketHandler implements WebSocketConfigurer {
  public static void main(String[] args) {
    SpringApplication.run(Pulse.class, args);
  }

  private final JdbcTemplate db;
  private final ObjectMapper mapper;

  public Pulse(JdbcTemplate db, ObjectMapper mapper) {
    this.db = db;
    this.mapper = mapper;
  }

  private final Set<WebSocketSession> clients = new CopyOnWriteArraySet<>();
  private final AtomicBoolean dirty = new AtomicBoolean();

  public void registerWebSocketHandlers(WebSocketHandlerRegistry r) {
    r.addHandler(this, "/stream");
  }

  public void afterConnectionEstablished(WebSocketSession s) {
    clients.add(s);
  }

  public void afterConnectionClosed(WebSocketSession s, CloseStatus status) {
    clients.remove(s);
  }

  void refresh() {
    dirty.set(true);
  }

  @Scheduled(fixedDelay = 500)
  public void notifyClients() {
    if (dirty.getAndSet(false))
      for (var s : clients)
        try {
          s.sendMessage(new TextMessage("refresh"));
        } catch (Exception e) {
          clients.remove(s);
        }
  }

  static long now() {
    return System.currentTimeMillis() / 1000;
  }

  static void check(boolean ok) {
    if (!ok) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
  }

  static void auth(String key) {
    if (!key.equals(System.getenv("TOKEN")))
      throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
  }

  @GetMapping("/api/health")
  public int health() {
    return db.queryForObject("select count(*) from fleet", Integer.class);
  }

  @GetMapping("/api/config")
  public Object config() {
    return db.queryForList(
        "select f.*,exists(select 1 from samples s where s.id=f.id and kind='gps') as has_fix from"
            + " fleet f where seeded order by id");
  }

  @GetMapping("/api/state")
  public JsonNode state() throws Exception {
    return TruckIds.state(mapper.readTree(
        db.queryForObject(
            """
select json_build_object('now',extract(epoch from now())::bigint,
'fleet',(select json_agg(x order by id) from (
select f.*,
(select scenario from controls c where c.id=f.id and scenario<>'Normal' and action not in ('Pause','Resume') order by seq desc limit 1) replay,
(select max(e.ts) from samples e where e.id=f.id and not e.late and e.kind='engine'
and e.ts >= extract(epoch from now())::bigint-30 and exists
(select 1 from samples g where g.id=e.id and not g.late and g.kind='gps' and g.ts=e.ts)) paired,
(select json_agg(payload order by ts) from (select ts,payload from samples where id=f.id and not late and kind='engine' order by ts desc limit 30)s) history,
(select payload from samples where id=f.id and not late and kind='gps' order by ts desc limit 1) gps
from fleet f where seeded)x),
'visits',coalesce((select json_agg(v order by starts) from (
select v.*, (select json_agg(t.ticket order by t.ticket) from visit_tasks t where t.visit=v.num) tasks from visits v)v),'[]'),
'tickets',coalesce((select json_agg(t order by num desc) from tickets t),'[]'),
'events',coalesce((select json_agg(a order by seq desc) from audit a),'[]'))::text
""",
            String.class)));
  }

  static double number(JsonNode n, String key, double min, double max) {
    var v = n.path(key);
    check(v.isNumber() && v.asDouble() >= min && v.asDouble() <= max);
    return v.asDouble();
  }

  @PostMapping("/internal/{kind}")
  @Transactional
  public void ingest(
      @RequestHeader(value = "X-Token", defaultValue = "") String key,
      @PathVariable String kind,
      @RequestBody JsonNode raw)
      throws Exception {
    auth(key);
    var data = mapper.createObjectNode();
    String id;
    long ts;
    if (kind.equals("gps")) {
      var p = raw.path("position");
      id = raw.path("device").path("uniqueId").asText();
      check(p.path("valid").asBoolean());
      if ("TP-112".equals(id)
          && p.path("latitude").asDouble() == 12.99123
          && System.getenv("TRACE_FIXTURE") != null) {
        var fixture = mapper.createObjectNode();
        fixture.set("device", mapper.createObjectNode().put("uniqueId", id));
        var sanitized = mapper.createObjectNode();
        for (String field :
            List.of("latitude", "longitude", "fixTime", "speed", "protocol", "valid"))
          sanitized.set(field, p.get(field));
        fixture.set("position", sanitized);
        mapper
            .writerWithDefaultPrettyPrinter()
            .writeValue(new java.io.File("docs/fixtures/position.json"), fixture);
      }
      try {
        ts = OffsetDateTime.parse(p.path("fixTime").asText()).toEpochSecond();
      } catch (Exception e) {
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
      }
      data.put("lat", number(p, "latitude", -90, 90))
          .put("lng", number(p, "longitude", -180, 180))
          .put("speed", number(p, "speed", 0, 150) * 1.852);
    } else {
      check(kind.equals("engine"));
      id = raw.path("id").asText();
      check(raw.path("ts").isIntegralNumber());
      ts = raw.path("ts").asLong();
      data.put("coolant", number(raw, "coolant", -40, 200))
          .put("oil", number(raw, "oil", 0, 20))
          .put("battery", number(raw, "battery", 0, 40))
          .put("rpm", number(raw, "rpm", 0, 6000));
      if (raw.has("fuel")) data.put("fuel", number(raw, "fuel", 0, 150));
    }
    check(ts > 0 && ts <= now() + 5);
    data.put("ts", ts);
    id = TruckIds.device(id);
    lock(id);
    Long newest =
        db.queryForObject(
            "select max(ts) from samples where id=? and kind=? and not late", Long.class, id, kind);
    boolean late = ts < now() - 8 || newest != null && ts < newest;
    boolean duplicate =
        db.update(
                "insert into samples(id,ts,kind,payload,late) values(?,?,?,?::jsonb,?) on conflict"
                    + " do nothing",
                id,
                ts,
                kind,
                data.toString(),
                late)
            == 0;
    if (duplicate || late) {
      db.update(
          """
          insert into deliveries(id,kind,duplicate_count,late_count) values(?,?,?,?)
          on conflict(id,kind) do update set
          duplicate_count=deliveries.duplicate_count+excluded.duplicate_count,
          late_count=deliveries.late_count+excluded.late_count
          """,
          id,
          kind,
          duplicate ? 1 : 0,
          duplicate ? 0 : 1);
      return;
    }
    if (kind.equals("engine")) {
      var history =
          db.query(
              """
              select ts, payload from samples where id=? and kind='engine' and not late
              order by ts desc limit 5
              """,
              (rs, i) -> {
                try {
                  return mapper.readTree(rs.getString("payload"));
                } catch (Exception e) {
                  throw new IllegalStateException(e);
                }
              },
              id);
      for (var rule : Rule.values()) {
        int count = rule.confirm(history);
        if (count == 0) continue;
        long since = history.get(Math.abs(count) - 1).get("ts").asLong();
        incident(
            id,
            rule.label,
            count > 0,
            since,
            ts,
            data.get(rule.sensor)
                + " "
                + rule.unit
                + " · "
                + (count > 0 ? rule.limit : "recovered")
                + " · "
                + Math.abs(count)
                + " readings · "
                + (ts - since)
                + " s");
      }
      Long last =
          db.queryForObject(
              "select max(ts) from samples where id=? and kind='gps' and not late", Long.class, id);
      // A long pause in both streams is not evidence of isolated GPS loss.
      // Allow the first paired fixes through after a restart or resume.
      if (last != null
          && ts - last >= 10
          && history.size() == 5
          && ts - history.getLast().get("ts").asLong() <= 12)
        incident(id, "GPS loss", true, last, ts, "No fix for " + (ts - last) + " s · limit 10 s");
    } else incident(id, "GPS loss", false, ts, ts, "Position restored");
    dirty.set(true);
  }

  Map<String, Object> lock(String id) {
    var rows = db.queryForList("select * from fleet where id=? and seeded for update", id);
    check(!rows.isEmpty());
    return rows.getFirst();
  }

  void log(int num, String actor, String action, String note) {
    db.update(
        "insert into audit(num,ts,actor,action,note) values(?,?,?,?,?)",
        num,
        now(),
        actor,
        action,
        note);
  }

  void incident(String id, String fault, boolean active, long since, long ts, String evidence) {
    var rows =
        db.queryForList(
            "select * from tickets where id=? and fault=? and status<>'Closed' for update",
            id,
            fault);
    if (rows.isEmpty()) {
      if (active) {
        int n =
            db.queryForObject(
                "insert into tickets(id,fault,started,evidence,updated,predecessor)"
                    + " values(?,?,?,?,?,(select max(num) from tickets where id=? and fault=?))"
                    + " returning num",
                Integer.class,
                id,
                fault,
                since,
                evidence,
                ts,
                id,
                fault);
        log(n, "Rules", fault, evidence);
      }
    } else if ((boolean) rows.getFirst().get("active") != active) {
      int n = (int) rows.getFirst().get("num");
      db.update(
          "update tickets set active=?,updated=?,status=case when ? and status='Resolved' then"
              + " 'Open' else status end,evidence=case when ? then ? else evidence end where num=?",
          active,
          ts,
          active,
          active,
          evidence,
          n);
      log(n, "Rules", active ? "Recurrence" : "Recovered", evidence);
    }
  }

  static final List<String> statuses =
      List.of("Open", "Acknowledged", "Assigned", "In progress", "Resolved", "Closed");

  record Step(String actor, String status, String owner, String note) {}

  @PostMapping("/api/ticket/{num}")
  @Transactional
  public void step(@PathVariable int num, @RequestBody Step cmd) {
    var rows = db.queryForList("select * from tickets where num=? for update", num);
    check(!rows.isEmpty());
    var t = rows.getFirst();
    check(
        cmd.actor != null
            && !cmd.actor.isBlank()
            && cmd.actor.length() < 80
            && cmd.note != null
            && cmd.note.length() < 500);
    check(statuses.indexOf(cmd.status) == statuses.indexOf(t.get("status")) + 1);
    String owner = (String) t.get("owner");
    if (cmd.status.equals("Assigned")) {
      check(cmd.owner != null && !cmd.owner.isBlank() && cmd.owner.length() < 80);
      owner = cmd.owner;
    }
    if (cmd.status.equals("Resolved") && (boolean) t.get("active")) check(!cmd.note.isBlank());
    if (cmd.status.equals("Closed")) check(!(boolean) t.get("active"));
    db.update(
        "update tickets set status=?,owner=?,updated=? where num=?", cmd.status, owner, now(), num);
    log(num, cmd.actor, cmd.status, owner + " " + cmd.note);
    dirty.set(true);
  }

  @PostMapping("/api/control/{id}/{scenario}")
  @Transactional
  public void control(@PathVariable String id, @PathVariable String scenario) {
    id = TruckIds.device(id);
    var row = lock(id);
    String action = scenario;
    int seed = (int) row.get("seed");
    if (List.of("Pause", "Resume").contains(scenario)) {
      db.update("update fleet set paused=? where id=?", scenario.equals("Pause"), id);
      scenario = (String) row.get("scenario");
    } else {
      if ("Replay".equals(scenario)) {
        var saved =
            db.queryForList(
                """
                select scenario,seed from controls where id=? and scenario<>'Normal'
                and action not in ('Pause','Resume') order by seq desc limit 1
                """,
                id);
        check(!saved.isEmpty());
        scenario = (String) saved.getFirst().get("scenario");
        seed = (int) saved.getFirst().get("seed");
      } else {
        check(
            List.of(
                    "Normal",
                    "Spike",
                    "Overheating",
                    "Oil pressure",
                    "Battery",
                    "GPS loss",
                    "Frozen coolant")
                .contains(scenario));
        seed = java.util.concurrent.ThreadLocalRandom.current().nextInt(1000000);
      }
      db.update(
          "update fleet set scenario=?,changed=?,seed=? where id=?", scenario, now(), seed, id);
    }
    db.update(
        "insert into controls(id,ts,action,scenario,seed) values(?,?,?,?,?)",
        id,
        now(),
        action,
        scenario,
        seed);
    dirty.set(true);
  }

  @PostMapping("/api/reset")
  @Transactional
  public void reset() {
    db.update("update fleet set scenario='Normal',paused=false,changed=? where seeded", now());
    for (String table : List.of("controls", "deliveries", "visits", "samples", "tickets"))
      db.update("delete from " + table + " where id in(select id from fleet where seeded)");
    dirty.set(true);
  }
}
