import IORedis from "ioredis"
import { Queue } from "bullmq"
import pg from "pg"

export const connection = new IORedis({ maxRetriesPerRequest: null })

export const reportQueue = new Queue("reports", {
    connection,
    defaultJobOptions: {
        attempts: 3,
        backoff: {
            type: 'exponential',
            delay: 1000,
        },
    }
})


const { Pool } = pg
let _pool: pg.Pool

export function getPool(): pg.Pool {
    if (!_pool) {
        _pool = new Pool({
            // connectionString: process.env.DATABASE_URL,
            connectionString: "postgresql://postgres:password@localhost:5433/report-postgres",
            max: 10,
            idleTimeoutMillis: 30000,
            connectionTimeoutMillis: 5000,
        })

        _pool.on("error", (err) => {
            console.error("Unexpected database pool error:", err)
        })
    }

    return _pool
}