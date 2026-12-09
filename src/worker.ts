import { Worker } from "bullmq";
import { connection, getPool } from "./config";


type ReportJobData = {
  email: string;
  reportType: "profile" | "payment" | "sales";
  filters: ReportFilters;
};

type Report = {
  report_title: string;
  records: unknown;
  generated_at: string;
}

type ReportFilters = {
  month?: string;
  year?: number;
  // add other filter fields as needed
};

async function sendReportEmail(email: string, data: Report) {
  const report = JSON.stringify(data)
  console.log(`Sending ${report} to ${email}`)

  await new Promise((resolve) => {
    setTimeout(resolve, 1000)
  })
}

// const reportGenerators: Record<string, (data: any) => Promise<Report>> = {
//   profile: async (data) => ({ report_title: "User Profile Summary", records: data, generated_at: new Date().toISOString() }),
//   payment: async (data) => ({ report_title: "Payment Activity Log", records: data, generated_at: new Date().toISOString() }),
//   sales: async (data) => { throw new Error("Simulated report generation failure") }
// }

const reportGenerators: Record<ReportJobData["reportType"], (email: string, filters: ReportFilters) => Promise<Report>> = {
  profile: async (email) => {
    const pool = getPool();
    const client = await pool.connect();
    let result;
    try {
      const query = {
        text: ` SELECT name, streams, participants
          FROM users WHERE email = $1`,
        values: [email]
      }

      const res = await client.query(query)
      if (res.rows.length === 0) {
        throw new Error(`No user found for ${email}`);
      }

      result = res.rows[0]
    } catch (error) {
      console.log({ error })
      throw error
    } finally {
      client.release();
    }

    return {
      report_title: "User Profile Summary",
      records: {
        name: result.name,
        streams: result.streams,
        participants: result.participants,
      },
      generated_at: new Date().toISOString()
    }
  },
  payment: async (email, filters) => {

    const { month, year } = filters;
    if (!month || !year) throw new Error("payment report requires month and year filters");

    const pool = getPool();
    const client = await pool.connect();
    let result;
    try {
      const query = {
        text: ` SELECT amount, month, year
          FROM payments WHERE user_email = $1
          AND month = $2
          AND year = $3
          `,
        values: [email, month, year]
      }

      const res = await client.query(query)
      if (res.rows.length === 0) {
        throw new Error(`No payment records for  ${month} ${year}`);
      }

      result = res.rows
    } catch (error) {
      console.log({ error })
      throw error
    } finally {
      client.release();
    }

    return {
      report_title: "Payment Activity Log",
      records: {
        month, year,
        total: result.reduce((sum, p) => sum + Number(p.amount), 0),
        payments: result
      },
      generated_at: new Date().toISOString()
    }

  },
  sales: async (email, filters) => {
    const { month, year } = filters;
    if (!month || !year) throw new Error("sales report requires month and year filters");
    const pool = getPool();
    const client = await pool.connect();
    let result;

    try {
      const query = {
        text: ` SELECT amount, month, year
          FROM sales WHERE user_email = $1
          AND month = $2
          AND year = $3
          `,
        values: [email, month, year]
      }

      const res = await client.query(query)
      if (res.rows.length === 0) {
        throw new Error(`No sales records for  ${month} ${year}`);
      }

      result = res.rows
    } catch (error) {
      console.log({ error })
      throw error
    } finally {
      client.release();
    }

    return {
      report_title: "Sales Activity Log",
      records: { month, year, sales: result },
      generated_at: new Date().toISOString()
    }
  }
}


const worker = new Worker<ReportJobData>("reports", async job => {
  const { email, reportType, filters } = job.data

  const generator = reportGenerators[reportType]
  if (!generator) throw new Error(`Unknown report type: ${reportType}`);

  const report = await generator(email, filters)

  await sendReportEmail(email, report)

  // what do you want this worker to do?
  // generate a report 
  // send to mail

  console.log(`✅ ${reportType} generated and sent to ${email}`);

  return {
    success: true,
    reportType,
    email,
  }
},
  {
    connection
  }
)

worker.on("ready", () => {
  console.log("Worker is ready and listening for jobs");
});

worker.on("active", (job) => {
  console.log(`Job ${job.id} is now active`);
});

worker.on('completed', (job, result) => {
  console.log(`Job ${job.id} completed`, result)
})

worker.on("failed", (job, error) => {
  if (!job) {
    console.error("Job failed (job was undefined):", error);
    return;
  }

  const maxAttempts = job?.opts.attempts ?? 1

  if (job.attemptsMade >= maxAttempts) {
    console.log(
      `Job ${job.id} has exhausted all ${maxAttempts} attempts and entered the final FAILED state.`,
      { attemptsMade: job.attemptsMade, maxAttempts, error: error?.message }
    );
  } else {
    console.log(
      `Job ${job.id} failed (attempt ${job.attemptsMade}/${maxAttempts}); will retry.`,
      { error: error?.message }
    );
  }

});

worker.on("error", (error) => {
  console.error("Worker error:", error);
});




// The API should reject invalid input early, but the worker should still validate 
// because jobs can enter the queue through other producers. - how can jobs enter through 
// other producers? what are the other producers? do i have just one in this project


// Should the worker run computative functions

// REPORT TABLE
// id, report_type, generated_at