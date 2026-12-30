# BloodBondu | Backend Infrastructure

**A Secure REST API for Blood Donation Management**

## Overview

BloodBondu Backend is the server-side infrastructure of the BloodBondu platform. It provides RESTful API services, handles business logic, manages database operations, and secures communication between the frontend and backend.

Built with Express.js and TypeScript, the API supports authentication, authorization, donor operations, blood request processing, volunteer management, and platform funding.

## Production Environment

| Configuration | Details |
|---|---|
| Project | BloodBondu API |
| API Server | Express.js |
| Runtime | Node.js |
| Language | TypeScript |
| Database | MongoDB |
| Deployment | Vercel |
| Production URL | https://bloodbondhu-s.vercel.app |
| API Prefix | `/api/v1` |
| Authentication | Better Auth |
| Payment Gateway | Stripe |

## Core Backend Responsibilities

### 1. Authentication & Authorization
- Email and password authentication.
- User session management with Better Auth.
- JWT token generation and verification.
- Role-based access control.
- Protected API endpoints.
- Account status validation.

### 2. Donor Operations
- Register and manage donor information.
- Store blood group and location details.
- Retrieve donor information.
- Filter and search eligible donors.
- Manage donor availability and donation status.

### 3. Blood Request Processing
- Create and store blood requests.
- Retrieve donation request records.
- Update request information and status.
- Handle donor responses.
- Maintain request ownership and authorization.
- Manage request lifecycle.

### 4. User & Role Management
The backend supports three primary roles:

| Role | Responsibility |
|---|---|
| Admin | Platform administration |
| Donor | Donor and donation operations |
| Volunteer | Volunteer-related operations |

### 5. Funding & Payment Processing
- Stripe Checkout session creation.
- Payment processing through Stripe.
- Webhook signature verification.
- Payment status management.
- Funding record management.

### 6. API Security
- CORS configuration.
- Authentication middleware.
- Role-based route protection.
- Environment-based secrets.
- Server-side request validation.
- Centralized error handling.

## Backend Technology

| Technology | Implementation |
|---|---|
| Node.js | Server runtime |
| Express.js | HTTP server and routing |
| TypeScript | Static typing |
| MongoDB | Persistent data storage |
| Mongoose | Database modeling |
| Better Auth | Authentication |
| JWT | Token-based authentication |
| Stripe | Payment processing |
| CORS | Cross-origin security |
| dotenv | Environment configuration |

## Development Setup

### Requirements
- Node.js
- npm
- MongoDB connection
- Stripe account (for funding integration)

### Installation

```bash
git clone https://github.com/moshiourcodes/BLOOD-DONAR-S.git

cd BLOOD-DONAR-S/api

npm install
```

### Environment Configuration

Create an `.env` file in the `api/` directory and configure the required server-side variables.

```env
NODE_ENV=development
PORT=8080

DATABASE_URL=your_mongodb_connection_string

CORS_ORIGIN=http://localhost:3000

BETTER_AUTH_SECRET=your_auth_secret
BETTER_AUTH_URL=http://localhost:8080

JWT_EXPIRES_IN=7d

STRIPE_SECRET_KEY=your_stripe_secret_key
STRIPE_WEBHOOK_SECRET=your_webhook_secret
STRIPE_CURRENCY=bdt

FRONTEND_URL=http://localhost:3000
```

Never commit actual credentials to GitHub.

### Run Locally

```bash
npm run dev
```

Server address:

`http://localhost:8080`

## Build & Validation

```bash
# TypeScript validation
npm run type-check

# Compile the backend
npm run build

# Run production build
npm start
```

## API Architecture

The backend follows a modular architecture that separates routing, business logic, database models, configuration, and middleware.

```text
Client Request
      |
      v
Express Application
      |
      v
API Routes
      |
      v
Authentication & Authorization
      |
      v
Module Controllers / Services
      |
      v
Mongoose Models
      |
      v
MongoDB
      |
      v
JSON Response
```

## API Endpoint Base

**Production**

`https://bloodbondhu-s.vercel.app/api/v1`

**Local**

`http://localhost:8080/api/v1`

Authentication endpoints are handled separately under `/api/auth`.

## Deployment

The API is hosted on Vercel.

Production endpoint:

https://bloodbondhu-s.vercel.app

Deployment requires the backend environment variables to be configured in the Vercel project.

## Mission

To provide a reliable, secure, and scalable backend infrastructure that makes blood donation coordination easier and helps connect donors with people who need blood.

---

**BloodBondu — Technology Connecting Lives.**
