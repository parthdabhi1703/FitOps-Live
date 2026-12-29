Parth, then we're changing the strategy completely.

**You have 48 hours. We're not building a complete e-commerce platform. We're building a convincing, working technical demonstration that makes the existing developer want you on their team.**

My recommendation: Build **FitOps Lite**, a mini fitness-commerce operations platform with a real MERN backend, working authentication, order management, WhatsApp integration and a locally deployed load-balanced infrastructure.

You should spend your time proving engineering ability, not polishing unnecessary features.

48-hour mission

# **FitOps Lite**

**MERN + DevOps + Business Automation**

[This is an Ecommerce Admin Dashboard by Farhan Israk on Dribbble](https://images.openai.com/static-rsc-4/0y64BxjYMJfypaVfBjDpo1SL36dtJFbojhmT5qAlAs37WwX_654B33vaBl1Z0SYaxR72Z-ZAS5_REv_Dk0Fe4j_Rf1pk1iNMns7AydSH-IeVItKPpgHD-pN9sB4MEZ9ylAWodX2vgO16MZp2TdR4wdU1On2d0e8_f59oHIqGWP0?purpose=inline)

[dribbble.com](https://dribbble.com/shots/27007317-This-is-an-Ecommerce-Admin-Dashboard?utm_source=chatgpt.com)

# **2 days**

Development time

# **₹0**

Software budget target

**Your development environment**

- Windows 11 + WSL2
- VS Code
- Antigravity for AI-assisted coding
- ChatGPT for architecture, debugging and explanations

## **1. What we're actually building**

Only five working modules:

| Module              | What must work                                  |
| ------------------- | ----------------------------------------------- |
| Authentication      | JWT, admin/customer roles                       |
| Commerce            | Products, orders, inventory                     |
| Customer operations | CRM, onboarding, support                        |
| Automation          | WhatsApp test integration                       |
| Infrastructure      | Docker, Nginx, multiple API instances, security |

Everything else becomes optional.

## **2. Feature priority**

**Must demonstrate**

P0

- JWT authentication
- Role-based authorization
- Product CRUD
- Order creation
- Customer dashboard
- API validation
- Docker deployment
- Nginx load balancing

  **Add if time permits**

  P1
- WhatsApp Cloud API
- Redis caching
- Razorpay test mode
- k6 load testing
- CRM follow-ups

  **Skip for now**

  P2
- Advanced shipping integrations
- AI chatbot
- Kubernetes
- Microservices
- Advanced analytics
- Complete customer lifecycle automation

# **3. Your 48-hour execution schedule**

Assuming you can dedicate around 8-10 focused hours each day:

## **Day 1 - Build the application**

Goal: Working MERN application

1. **Hour 1: Environment and setup**
   - Configure WSL2 Ubuntu.
   - Verify Node.js, npm and Git.
   - Create GitHub repository.
   - Initialize React and Express.
2. **Hours 2-3: Backend**
   - MongoDB connection.
   - User and Product models.
   - JWT login and registration.
   - Admin/customer authorization.
   - API error handling.
3. **Hours 4-5: Commerce**
   - Product catalogue.
   - Product creation and editing.
   - Order creation.
   - Inventory management.
4. **Hours 6-7: Frontend**
   - Login page.
   - Admin dashboard.
   - Product management.
   - Order management.
   - Customer management.
5. **Hours 8-9: Integration**
   - Connect frontend to backend.
   - Test JWT.
   - Test APIs using Postman.
   - Fix major bugs.
6. **Hour 10: GitHub**
   - Commit code.
   - Write README.
   - Add sample data.

## **Day 2 - Make it engineering-grade**

Goal: Deployment and technical demonstration

1. **Hours 1-2: Security**
   - Helmet.
   - Rate limiting.
   - Zod validation.
   - Password hashing.
   - Authorization testing.
2. **Hours 3-4: Docker and Nginx**
   - Dockerize backend.
   - Run two API instances.
   - Configure Nginx.
   - Demonstrate request distribution.
3. **Hours 5-6: Traffic testing**
   - Install k6.
   - Run 20, 50 and 100 virtual user tests.
   - Record response times and errors.
4. **Hour 7: WhatsApp integration**
   - Attempt Meta Cloud API test integration.
   - Demonstrate an order notification.
   - If credentials aren't available, demonstrate the notification adapter in mock mode.
5. **Hour 8: Deployment**
   - Run on Ubuntu/WSL2 or an available free hosting environment.
   - Document VPS deployment.
   - Demonstrate health checks and restart recovery.
6. **Hours 9-10: Presentation**
   - Record a demo.
   - Prepare architecture diagram.
   - Prepare performance report.
   - Rehearse technical explanations.

# **4. Exact development environment setup**

Let's eliminate setup friction.

Open Ubuntu in WSL2.

First, verify your environment:

```bash
wsl --version
```

Inside Ubuntu:

```bash
sudo apt update && sudo apt upgrade -y

sudo apt install -y \
  git curl build-essential unzip

node -v
npm -v
git --version
```

If Node.js is missing, install an active LTS version using the official Node.js installation guidance or nvm.

Create your project:

```bash
mkdir -p ~/projects/fitops-lite
cd ~/projects/fitops-lite

mkdir client server infrastructure docs
```

Use this structure:

```plaintext
fitops-lite/
│
├── client/
│   └── React + Vite
│
├── server/
│   └── Express + MongoDB
│
├── infrastructure/
│   ├── nginx/
│   └── docker/
│
├── docs/
│   ├── architecture.md
│   ├── security.md
│   └── performance.md
│
├── docker-compose.yml
└── README.md
```

**Important:** Keep your project inside the WSL Linux filesystem (`~/projects`), not `/mnt/c`, for better development performance.

# **5. Your Antigravity master prompt**

Don't ask AI to build the entire project in one giant prompt. That's how you get broken imports, inconsistent schemas and fake functionality.

Give Antigravity this project specification first.

# FITOPS LITE - PROJECT MASTER SPECIFICATION

Act as a senior full-stack MERN engineer and DevOps engineer.

Build a demonstration application called FitOps Lite.

## Objective

Create a fitness-commerce operations platform that demonstrates my ability to contribute to an existing MERN e-commerce startup as a junior developer.

## Technology

- React + Vite
- Tailwind CSS
- Node.js
- Express.js
- MongoDB
- JWT authentication
- bcrypt
- Zod validation
- Docker
- Nginx
- k6

## Core modules

### 1. Authentication

- Register and login.
- JWT authentication.
- Refresh token mechanism.
- Admin and customer roles.
- Protected routes.
- Secure password hashing.

### 2. Products

- Create products.
- Edit products.
- Delete products.
- Product listing.
- Search and filtering.
- Inventory quantities.

### 3. Orders

- Create orders.
- Calculate totals on the backend.
- Update order status.
- Track customer orders.
- Update inventory safely.

### 4. Customer management

- Customer listing.
- Customer profiles.
- Order history.
- Onboarding status.
- Support tickets.

### 5. Notifications

- Create a notification service abstraction.
- Support WhatsApp Cloud API integration.
- Provide mock notification mode for local demonstrations.
- Never expose API credentials to frontend code.

### 6. Infrastructure

- Docker configuration.
- Two Express backend instances.
- Nginx reverse proxy and load balancing.
- Health endpoint.
- Environment configuration.
- k6 test script.

### 7. Security

- Helmet.
- Rate limiting.
- Zod validation.
- Role-based access control.
- Secure token handling.
- CORS restrictions.
- Webhook verification where applicable.

## Engineering requirements

- Use modular MVC architecture.
- Maintain a clean folder structure.
- Use reusable React components.
- Use consistent API responses.
- Implement proper error handling.
- Never hardcode secrets.
- Include seed data.
- Write tests for critical functionality.
- Do not introduce unnecessary dependencies.

## Development rules

1. Inspect the existing repository before modifying anything.
2. Create an implementation plan.
3. Implement one module at a time.
4. Test every module before proceeding.
5. Never claim an integration works without testing it.
6. Explain important architecture decisions.
7. Maintain a list of completed and pending tasks.
8. Prioritize a working MVP over unnecessary complexity.

Start by creating the architecture and implementation checklist. Do not generate the entire application in one step.

# **6. Build these features in this order**

These are the individual prompts to give Antigravity after the master specification.

**Task 1 - Backend foundation**

Highest priority

```plaintext
Build the Express backend with MongoDB.
Implement User and Product models,
authentication, JWT and role-based
authorization. Add validation and error
handling. Test all endpoints.
```

**Task 2 - Commerce**

```plaintext
Build product CRUD, shopping cart,
order creation and inventory management.
Calculate all prices on the server.
Add proper authorization and validation.
```

**Task 3 - Admin frontend**

```plaintext
Build a professional fitness commerce
admin dashboard using React and Tailwind.

Include products, orders, customers,
onboarding and support tickets.

Connect everything to the real backend.
```

**Task 4 - Infrastructure**

```plaintext
Create Docker configuration for two
Express API instances.

Configure Nginx load balancing.
Add an instance identification endpoint.
Add health checks and restart policies.
Provide instructions to test distribution.
```

**Task 5 - Performance and security**

```plaintext
Add Helmet, rate limiting, Zod validation,
authentication protections and secure
configuration.

Create k6 scripts for 20, 50 and 100
virtual users.

Generate a performance report template.
```

**Task 6 - WhatsApp**

```plaintext
Create a WhatsApp notification service
with two modes:

1. Meta WhatsApp Cloud API.
2. Mock mode for local testing.

Trigger an order confirmation notification
after verified order creation.

Log delivery status and handle failures.
```

# **7. Your infrastructure demonstration**

You can demonstrate load balancing without buying a VPS.

Use Docker Compose locally in WSL2:

```plaintext
Windows 11
   |
   WSL2 Ubuntu
   |
   Docker Compose
   |
   +-- Nginx :8080
   |
   +-- API 1 :5001
   |
   +-- API 2 :5002
   |
   +-- MongoDB
```

Your Nginx configuration can use:

```nginx
upstream fitops_backend {
    least_conn;

    server api1:5000;
    server api2:5000;
}

server {
    listen 80;

    location /api/ {
        proxy_pass http://fitops_backend;

        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

Then test:

```bash
for i in {1..20}; do
  curl -s http://localhost:8080/api/instance
  echo
done
```

You should see both backend instances receiving requests.

Note: This demonstrates reverse proxy load distribution, not production-grade high availability. For a real VPS demonstration, you'll need an actual server deployment. Don't describe a WSL2 deployment as a public VPS deployment.

# **8. What you should actually show in your interview**

## **10-minute technical demo**

**01. Login**

1 min

Show JWT authentication and admin/customer access restrictions.

**02. Product and order**

2 min

Create a fitness product and place a sample order.

**03. Customer operations**

1 min

Show customer details, onboarding and support.

**04. WhatsApp**

1 min

Show a test notification or clearly labelled mock integration.

**05. Infrastructure**

2 min

Show Docker containers, Nginx and two API instances.

**06. Traffic and security**

2 min

Show k6 results and authorization tests.

**07. Architecture**

1 min

Explain how the system could be adapted to their existing platform.

# **9. What not to compromise on**

There are five things I'd rather see you finish properly than ten features that only look functional.

1. Login and role-based authorization actually work.
2. Product and order operations actually work.
3. Backend and frontend communicate correctly.
4. Docker and Nginx actually run.
5. You can explain every important part of the code.

WhatsApp, payment integration and Redis are secondary if time runs out.

# **10. Your starting checklist**

**Day 1 - Getting started**

0/8

Install/verify WSL2 Ubuntu

Verify Node.js, npm and Git

Open project inside WSL2 in VS Code

Open Antigravity and create project workspace

Create GitHub repository: fitops-lite

Paste the master specification

Generate architecture and implementation checklist

Start backend authentication module

Start backend implementation&#x20;

## **One final piece of advice**

Parth, you are approaching this as an engineering student trying to prove ten skills in two days.

Instead, approach it as a junior engineer trying to solve one business problem:

**"How can I help an existing fitness e-commerce development team reduce its technical workload?"**

Your project is the evidence. Your ability to explain it is the interview.

And remember: if you finish a working MERN application with secure authentication, Docker, Nginx load balancing and a reproducible performance test, that's already a respectable two-day technical demonstration.

Let's build something real.