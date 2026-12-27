alter table samples add column late boolean not null default false;
alter table fleet add column seed integer not null default 731;
alter table tickets add column predecessor integer references tickets on delete set null;
with prior as (
  select num,lag(num) over(partition by id,fault order by num) prior from tickets
)
update tickets t set predecessor=p.prior from prior p where t.num=p.num;

create table controls (
  seq serial primary key, id text not null references fleet, ts bigint not null,
  action text not null, scenario text not null, seed integer not null
);
insert into controls(id,ts,action,scenario,seed)
select id,case when changed=0 then extract(epoch from now())::bigint else changed end,
'Initial state',scenario,seed from fleet where seeded;
create index control_time on controls(id,ts);

create table deliveries (
  id text references fleet,kind text,duplicate_count bigint not null default 0,
  late_count bigint not null default 0, primary key(id,kind)
);

create table visits (
  num serial primary key, id text not null references fleet,
  bay int not null check(bay between 1 and 24),
  technician text not null, starts bigint not null, ends bigint not null check(ends>starts),
  exclude using gist (int4range(bay,bay,'[]') with =, int8range(starts,ends) with &&)
);
create table visit_tasks (
  visit int references visits on delete cascade,
  ticket int references tickets on delete cascade,
  minutes int not null check(minutes between 5 and 480),
  primary key(visit,ticket)
);
