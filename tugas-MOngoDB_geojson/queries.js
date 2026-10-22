// node queries.js   (jalankan setelah import.js)
import { MongoClient } from "mongodb";

const client = new MongoClient(process.env.MONGODB_URI || "mongodb://localhost:27017");
await client.connect();
const col = client.db("geodb").collection("features");
const title = (t) => console.log(`\n=== ${t} ===`);

// titik acuan: point "Rektorat" dari data sendiri
const rektorat = await col.findOne({ "geometry.type": "Point", "properties.nama": "Rektorat" });
const ref = rektorat.geometry;

// 1. $near : point dalam radius 100 m dari Rektorat (urut terdekat)
title("1. $near - point <= 100 m dari Rektorat");
console.log((await col.find({
  "geometry.type": "Point",
  geometry: { $near: { $geometry: ref, $maxDistance: 100 } }
}).toArray()).map(d => d.properties.nama));

// 2. $geoWithin : objek yang berada penuh di dalam kotak area (separuh barat kampus)
title("2. $geoWithin - objek di dalam kotak area");
console.log((await col.find({
  geometry: { $geoWithin: { $geometry: {
    type: "Polygon",
    coordinates: [[[107.5745,-6.8750],[107.5760,-6.8750],[107.5760,-6.8715],[107.5745,-6.8715],[107.5745,-6.8750]]]
  } } }
}).toArray()).map(d => `${d.geometry.type}: ${d.properties.nama ?? "(tanpa nama)"}`));

// 3. $geoIntersects : titik Masjid ada di dalam poligon apa?
title("3. $geoIntersects - poligon yang memuat titik Masjid");
const masjid = await col.findOne({ "geometry.type": "Point", "properties.nama": "Masjid" });
console.log((await col.find({
  "geometry.type": "Polygon",
  geometry: { $geoIntersects: { $geometry: masjid.geometry } }
}).toArray()).map(d => d.properties.nama));

// 4. $geoIntersects : polyline yang menyentuh poligon Pendopo
title("4. $geoIntersects - polyline yang memotong/menyentuh Pendopo");
const pendopo = await col.findOne({ "geometry.type": "Polygon", "properties.nama": "Pendopo" });
console.log((await col.find({
  "geometry.type": "LineString",
  geometry: { $geoIntersects: { $geometry: pendopo.geometry } }
}).toArray()).map(d => d.properties.nama ?? "(tanpa nama)"));

// 5. aggregate $geoNear : 5 objek terdekat + jarak (meter)
title("5. $geoNear - 5 terdekat dari Rektorat + jarak");
console.log(await col.aggregate([
  { $geoNear: { near: ref, distanceField: "jarak_m", spherical: true, key: "geometry" } },
  { $limit: 5 },
  { $project: { _id: 0, nama: "$properties.nama", tipe: "$geometry.type", jarak_m: { $round: ["$jarak_m", 1] } } }
]).toArray());

// 6. bukti index 2dsphere dipakai
title("6. explain - harus ada GEO_NEAR_2DSPHERE / IXSCAN");
const ex = await col.find({ geometry: { $near: { $geometry: ref, $maxDistance: 100 } } }).explain("queryPlanner");
console.log(JSON.stringify(ex.queryPlanner.winningPlan, null, 1));

await client.close();
