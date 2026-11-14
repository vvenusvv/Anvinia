import { scriptDb } from "./db";

const { migrate, close } = await scriptDb();
await migrate();
await close();
console.log("Migrations applied.");
