# Background Report Generator

A backend application for generating reports asynchronously using Node.js, TypeScript, BullMQ, Redis, and PostgreSQL.

The application separates report requests from report processing. An API accepts report-generation requests and places jobs on a Redis-backed queue. A dedicated worker consumes those jobs, retrieves the required data from PostgreSQL, generates the requested report, and handles delivery.

The project explores the design and implementation of reliable background processing systems, with particular attention to retries, failure handling, idempotency, and job lifecycle management.

## Overview

Report generation can involve database queries, data aggregation, file generation, and external service calls. Performing all of this work inside an HTTP request can increase response times, consume server resources, and make the application less resilient to failures.

This project uses a job queue to move report processing outside the API request-response cycle.

When a client requests a report:

1. The API validates the request.
2. The API adds a report-generation job to a BullMQ queue.
3. The API returns an acceptance response and job identifier.
4. A separate worker retrieves the job.
5. The worker queries PostgreSQL for the required data.
6. The worker generates the report and initiates delivery.

This allows the API and report-processing workload to run independently.

## Architecture

```text
                 Client
                    |
                    | POST /report
                    v
              Express API
                    |
                    | Add job
                    v
              BullMQ Queue
                 (Redis)
                    |
                    | Consume job
                    v
              Background Worker
                    |
                    | Query report data
                    v
               PostgreSQL
                    |
                    | Return records
                    v
              Report Generator
                    |
                    v
              Email Delivery
              (simulated)
```

The API and worker run as separate Node.js processes and communicate through Redis.

### Main components

| Component | Responsibility |
|---|---|
| Express API | Accepts and validates report requests. |
| BullMQ | Manages report-generation jobs, retries, and job execution state. |
| Redis | Provides the backing storage for the job queue. |
| Background worker | Processes jobs independently of the API. |
| PostgreSQL | Stores the source data used to generate reports. |
| Report generators | Retrieve and transform data into report-specific output. |
| Email delivery | Simulates sending generated reports to recipients. |

## Features

### Asynchronous report generation

Report generation is handled by a dedicated worker rather than blocking the API request.

The API returns an HTTP `202 Accepted` response once a job has been successfully queued.

### Multiple report types

The application currently supports three report types:

- **Profile reports:** Retrieve user profile information and activity metrics.
- **Payment reports:** Retrieve payment records and calculate payment totals.
- **Sales reports:** Retrieve sales records for a specified reporting period.

### Parameter-based report requests

Clients provide report parameters rather than sending the complete dataset.

The worker is responsible for retrieving the relevant records from PostgreSQL and generating the report.

### Retry and backoff

Failed jobs can be retried automatically using BullMQ's retry configuration.

The current configuration uses:

- Maximum attempts: 3
- Backoff strategy: Exponential
- Initial backoff delay: 1 second

### Failure handling and job events

The worker listens for job lifecycle events, including:

- `ready`
- `active`
- `completed`
- `failed`
- `error`

These events provide visibility into job execution and failures.

### Database connection pooling

PostgreSQL connections are managed using a reusable connection pool rather than creating a new pool for every database operation.

## Technology Stack

| Technology | Purpose |
|---|---|
| Node.js | JavaScript runtime |
| TypeScript | Static typing |
| Express | HTTP API |
| BullMQ | Job queue and background processing |
| Redis | Queue storage and coordination |
| PostgreSQL | Relational database |
| node-postgres (`pg`) | PostgreSQL client |
| ioredis | Redis client |

## Getting Started

### Prerequisites

Make sure you have the following installed:

- Node.js
- npm
- PostgreSQL
- Redis

### Installation

Clone the repository:

```bash
git clone <repository-url>
cd report-generator
```

Install dependencies:

```bash
npm install
```

### Environment configuration

Configure the application to connect to your PostgreSQL and Redis instances.

For a local development environment, the database connection and Redis connection should be configured in the application configuration.

Avoid committing database credentials or other secrets to version control. Use environment variables for connection strings and sensitive configuration.

### Database setup

Create the PostgreSQL database and the tables required by the report generators.

The current implementation expects source data for:

- Users
- Payments
- Sales

Apply the relevant SQL schema before submitting report requests.

### Running the application

Start the API in one terminal:

```bash
npx tsx src/server.ts
```

Start the background worker in another terminal:

```bash
npm run worker
```

The API and worker must run concurrently. Both processes need access to the same Redis instance and queue.

## API

### Generate a report

**Endpoint:** `POST /report`

The endpoint accepts a report request and queues it for asynchronous processing.

Example request:

```json
{
  "email": "user@example.com",
  "reportType": "payment",
  "filters": {
    "month": "October",
    "year": 2026
  }
}
```

Supported report types:

| Report type | Required filters |
|---|---|
| `profile` | None |
| `payment` | `month`, `year` |
| `sales` | `month`, `year` |

Example response:

```json
{
  "message": "Report generation accepted",
  "jobId": "26"
}
```

The returned job identifier can be used to identify the queued job.

A successful response means the job was accepted by the queue. It does not mean report generation or delivery has completed.

## Background Processing

The worker is responsible for executing report-generation jobs.

For each job, it:

1. Reads the report request data.
2. Selects the appropriate report generator.
3. Retrieves the required records from PostgreSQL.
4. Applies the requested filters and transformations.
5. Generates the report.
6. Initiates email delivery.
7. Returns a processing result to BullMQ.

If processing fails, BullMQ can retry the job according to its configured retry and backoff policy.

## Engineering Concepts Explored

This project is also a practical exploration of backend reliability and distributed processing concepts.

The areas being implemented and investigated include:

- **Background processing:** Separating long-running operations from HTTP request handling.
- **Message queues:** Using Redis and BullMQ to distribute work between producers and consumers.
- **Retry strategies:** Handling transient failures with exponential backoff.
- **Idempotency:** Preventing duplicate effects when a job is processed more than once.
- **Failure recovery:** Understanding worker crashes and job redelivery.
- **Job lifecycle management:** Tracking pending, active, completed, and failed jobs.
- **Database consistency:** Investigating the dual-write problem and transactional outbox pattern.

## Project Status

This is an actively developed learning project. The implementation is being expanded incrementally as additional reliability and observability concerns are explored.

| Capability | Status |
|---|---|
| Express API | Implemented |
| BullMQ queue integration | Implemented |
| Separate background worker | Implemented |
| PostgreSQL integration | Implemented |
| Parameter-based report generation | Implemented |
| Multiple report generators | Implemented |
| Retry and exponential backoff | Implemented |
| Job lifecycle event handling | Implemented |
| Idempotent report processing | In progress |
| Worker crash and recovery testing | Planned |
| Job status API | Planned |
| Transactional outbox | Planned |

## Design Considerations

A central goal of this project is to understand the difference between successfully enqueueing a job and successfully completing the work represented by that job.

Queue-based processing introduces additional failure scenarios. A worker may fail while processing a job, a job may be delivered more than once, and a database operation may succeed while publishing a job to Redis fails.

The project investigates these scenarios and the techniques used to make asynchronous processing more reliable.

## License

[Add your chosen license here.]