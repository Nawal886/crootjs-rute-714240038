// npm i mongodb
// node import.js
import { MongoClient } from "mongodb";
import fs from "fs";

const uri = process.env.MONGODB_URI || "mongodb://localhost:27017";
const client = new MongoClient(uri);

const fc = JSON.parse(fs.readFileSync("./OTW_kampus_lengkap.geojson", "utf8"));

try {
  await client.connect();
  const col = client.db("geodb").collection("features");

  await col.deleteMany({});                       // biar bisa dijalankan ulang
  const res = await col.insertMany(fc.features);  // 1 feature = 1 document
  console.log("Inserted:", res.insertedCount);

  // geospatial index
  console.log("Index:", await col.createIndex({ geometry: "2dsphere" }));
} finally {
  await client.close();
}
