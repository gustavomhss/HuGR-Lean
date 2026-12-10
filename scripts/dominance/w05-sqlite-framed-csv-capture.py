#!/usr/bin/env python3
"""Reuse the frozen one-invocation capture method with a new synthetic domain."""
import importlib.util
from pathlib import Path
spec=importlib.util.spec_from_file_location("capture",Path(__file__).with_name("w05-sqlite-lexical-holdout-capture.py"))
native=importlib.util.module_from_spec(spec);spec.loader.exec_module(native)
QUERIES={
"lookup":"SELECT tracking FROM parcels WHERE id=17",
"route-range":"SELECT tracking,weight FROM parcels WHERE depot_id=3 AND weight BETWEEN 20 AND 90 ORDER BY weight,tracking LIMIT 18",
"late-routes":"""SELECT d.region,p.service,COUNT(*) AS parcels,SUM(p.weight) AS weight,
SUM(CASE WHEN s.delay>12 THEN 1 ELSE 0 END) AS late
FROM depots d JOIN parcels p ON p.depot_id=d.id JOIN scans s ON s.parcel_id=p.id
WHERE s.kind='delivered' GROUP BY d.region,p.service HAVING COUNT(*)>2
ORDER BY late DESC,weight DESC,d.region,p.service""",
"missing-delivery":"""SELECT p.tracking,p.service,
(SELECT MAX(s.minute) FROM scans s WHERE s.parcel_id=p.id AND s.kind='loaded') AS loaded
FROM parcels p WHERE EXISTS(SELECT 1 FROM scans s WHERE s.parcel_id=p.id AND s.kind='loaded')
AND NOT EXISTS(SELECT 1 FROM scans s WHERE s.parcel_id=p.id AND s.kind='delivered')
ORDER BY loaded,p.tracking""",
"scan-gaps":"""WITH ordered AS (SELECT p.depot_id,s.parcel_id,s.minute,
LAG(s.minute) OVER(PARTITION BY s.parcel_id ORDER BY s.minute,s.id) AS previous
FROM scans s JOIN parcels p ON p.id=s.parcel_id)
SELECT depot_id,parcel_id,minute,minute-previous AS gap,
DENSE_RANK() OVER(PARTITION BY depot_id ORDER BY minute-previous DESC)
FROM ordered WHERE previous IS NOT NULL ORDER BY depot_id,parcel_id,minute""",
"depot-tree":"""WITH RECURSIVE route(id,parent_id,depth,path) AS (
SELECT id,parent_id,0,CAST(id AS TEXT) FROM depots WHERE parent_id IS NULL
UNION ALL SELECT d.id,d.parent_id,r.depth+1,r.path||'/'||d.id FROM depots d JOIN route r ON d.parent_id=r.id
), totals AS MATERIALIZED (SELECT depot_id,COUNT(*) AS n,SUM(weight) AS w FROM parcels GROUP BY depot_id)
SELECT route.id,depth,path,COALESCE(n,0),COALESCE(w,0),
SUM(COALESCE(w,0)) OVER(ORDER BY path) FROM route LEFT JOIN totals ON totals.depot_id=route.id ORDER BY path""",
"service-intersection":"""SELECT depot_id,service FROM parcels WHERE weight>70
INTERSECT SELECT p.depot_id,p.service FROM parcels p JOIN scans s ON p.id=s.parcel_id WHERE s.delay>15
EXCEPT SELECT depot_id,service FROM parcels WHERE weight<10 ORDER BY depot_id,service""",
"damage-summary":"""WITH damage AS MATERIALIZED (
SELECT parcel_id,COUNT(*) AS n,MAX(delay) AS worst FROM scans WHERE kind='exception' GROUP BY parcel_id)
SELECT d.region,p.service,SUM(COALESCE(x.n,0)),
json_group_array(json_object('tracking',p.tracking,'worst',x.worst)), 'São Paulo, "fragile"', 'A'||char(10)||'B'
FROM depots d JOIN parcels p ON p.depot_id=d.id LEFT JOIN damage x ON x.parcel_id=p.id
GROUP BY d.region,p.service ORDER BY d.region,p.service""",
"two-stage-rank":"""WITH weights AS (SELECT depot_id,service,SUM(weight) AS total FROM parcels GROUP BY depot_id,service),
ranked AS (SELECT *,ROW_NUMBER() OVER(PARTITION BY depot_id ORDER BY total DESC,service) AS rank FROM weights)
SELECT r.depot_id,r.service,r.total,r.rank,
(SELECT COUNT(*) FROM ranked q WHERE q.service=r.service AND q.total>r.total)
FROM ranked r WHERE r.rank<=2 ORDER BY r.depot_id,r.rank""",
"invalid-column":"SELECT missing_fixture_column FROM parcels"
}
SETUP=b"""CREATE TABLE depots(id INTEGER PRIMARY KEY,parent_id INTEGER,region TEXT NOT NULL);
CREATE TABLE parcels(id INTEGER PRIMARY KEY,depot_id INTEGER NOT NULL,tracking TEXT NOT NULL,service TEXT NOT NULL,weight INTEGER NOT NULL);
CREATE TABLE scans(id INTEGER PRIMARY KEY,parcel_id INTEGER NOT NULL,minute INTEGER NOT NULL,kind TEXT NOT NULL,delay INTEGER NOT NULL);
CREATE INDEX depots_parent ON depots(parent_id);
CREATE INDEX parcel_depot_weight ON parcels(depot_id,weight,tracking);
CREATE INDEX parcel_service ON parcels(service,depot_id);
CREATE INDEX scan_parcel_time ON scans(parcel_id,minute,id);
CREATE INDEX scan_kind ON scans(kind,parcel_id);
WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<31)
INSERT INTO depots SELECT i,CASE WHEN i=1 THEN NULL ELSE CAST(i/2 AS INTEGER) END,'region-'||(i%6) FROM n;
WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<311)
INSERT INTO parcels SELECT i,1+(i*11)%31,'parcel-'||i,CASE i%4 WHEN 0 THEN 'economy' WHEN 1 THEN 'priority' WHEN 2 THEN 'cold' ELSE 'standard' END,1+(i*17)%101 FROM n;
WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<3100)
INSERT INTO scans SELECT i,1+(i*19)%311,(i*37)%1440,CASE i%5 WHEN 0 THEN 'exception' WHEN 1 THEN 'loaded' WHEN 2 THEN 'delivered' ELSE 'transit' END,(i*13)%45 FROM n;
ANALYZE;
"""
if __name__=="__main__":
    native.QUERIES=QUERIES
    native.ELIGIBLE=set(QUERIES)-{"lookup","invalid-column"}
    native.setup=lambda:SETUP
    raise SystemExit(native.main())
