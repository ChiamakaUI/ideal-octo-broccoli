import 'dotenv/config'
import express, { Request, Response } from "express"
import crypto from "node:crypto"
import { reportQueue } from "./config"
import { sortObjectKeys } from './utils'

const app = express()

const PORT = process.env.PORT || 8080

app.use(express.json())

app.post("/report", async (req: Request, res: Response) => {
    const { email, reportType, filters } = req.body

    // add reports to the report queue so workers can pick them up 

    if (!email || !reportType || !filters) {
        return res.status(400).json({
            error: 'reportType, email and data are required',
        })
    }

    if (reportType !== "profile" && reportType !== "payment" && reportType !== "sales") {
        return res.status(400).json({
            error: 'only profile, sales and payment reports can be generated',
        })
    }

    const normalizedFilters = sortObjectKeys(filters)
    
    const key = `${email}:${reportType}:${JSON.stringify(normalizedFilters)}`

    const hashedKey = crypto.createHash("sha256").update(key).digest("hex")

    try {
        const job = await reportQueue.add("report-generation", {
            email, reportType, filters
        })

        return res.status(202).json({
            message: "Report generation accepted",
            jobId: job.id
        });
    } catch (error) {
        console.error("Failed to enqueue report:", error);
        return res.status(500).json({
            error: "Could not schedule report generation"
        })
    }
})

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
})

// instead of adding to the report queue, push record to db 
// the queue gets the record details from the db


// {
//   "email": "user@example.com",
//   "reportName": "monthly-sales",
//   "data": {
//     "month": "October",
//     "year": 2026,
//     "sales": 1200
//   }
// }

// {
//   "email": "test@example.com",
//   "reportType": "profile",
//   "data": {
//     "name": "Chiamaka",
//     "streams": 25,
//     "participants": 500
//   }
// }