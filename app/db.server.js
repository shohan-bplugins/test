import { PrismaClient } from "@prisma/client";

// One client (and one connection pool) per process. In development the module
// is re-evaluated on every HMR update, so the instance is parked on `global`
// and reused; the previous version created a second client on first load.
const prisma = global.prisma || new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  global.prisma = prisma;
}

export default prisma;
