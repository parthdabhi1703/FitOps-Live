Parth, I've reviewed your screenshots and `Progress.md`. First, some good news: **you've already built much more than a basic MERN project.** Don't restart it. We should upgrade what you've already built.

Your progress report confirms:

- Backend: 24/24 automated tests passing.
- Frontend: production build passing.
- Storefront: catalogue, cart, orders and support tickets implemented.
- Admin: dashboard, products, orders, customers, tickets and notifications implemented.
- Docker + Nginx: configuration created, but live runtime testing is pending.
- WhatsApp: mock mode and API adapter implemented, but live Meta API not verified.

Progress.md

## **1. What I want to change**

Your current storefront is functional, but visually it looks like a basic inventory management application.

I want to transform it into a proper fitness-commerce shopping experience inspired by STHIROOT, while preserving your existing backend.

[Natural Supplement Shopify Landing Page Design UX – NutriGo by IdeatedLab – Growth UX & Product Design Studio on Dribbble](https://images.openai.com/static-rsc-4/QyiAPGwTMP0kNym7YKHH-6_zeVi79ZIyQ-Ow9ZVlfE79eKzFJFxQwRC2Q0VYGbCpnx25utGbeFdRcQfWMAIh_22ny4gBO5cM-X6CsxfdbMKfSdIiaNBCKO9OClrXlI_KfNxh3DYDN5Qgb8nLdroHWAb5CY96kIzdJv4ejGDJ-WQ?purpose=inline)

**New customer storefront**

Premium shopping experience, product imagery and conversion-focused layout.

[This is an Ecommerce Admin Dashboard by Farhan Israk on Dribbble](https://images.openai.com/static-rsc-4/0y64BxjYMJfypaVfBjDpo1SL36dtJFbojhmT5qAlAs37WwX_654B33vaBl1Z0SYaxR72Z-ZAS5_REv_Dk0Fe4j_Rf1pk1iNMns7AydSH-IeVItKPpgHD-pN9sB4MEZ9ylAWodX2vgO16MZp2TdR4wdU1On2d0e8_f59oHIqGWP0?purpose=inline)

**Connected admin panel**

Professional operational dashboard with real backend data.

### **Proposed navigation**

**Customer side**

- Home
- Shop All
- Supplements
- Fitness Equipment
- Wellness Programs
- My Orders
- Support / Raise a Ticket
- Account / Login

**Admin side**

- Overview
- Products & Inventory
- Orders
- Customers
- Support Tickets
- WhatsApp Notifications
- Chatbot Configuration
- System Health

### **Three additions**

1. **Gemini AI shopping assistant:** Bottom-right floating chat widget.
2. **Better product pages:** Product photography, benefits, descriptions, pricing and stock.
3. **Connected support:** Customers create tickets; administrators can view and reply from the admin panel.

## **2. Important: Your Gemini chatbot design**

[E-Commerce Checkout Page with AI Chat Assistant by Mostafizur Rahaman on Dribbble](https://images.openai.com/static-rsc-4/nOuXErS-8gecaVERRBqGu5RRxy1bfxQp27g2PR9ol8ZDpuDhKLOtqAE_V6oGNH6fDYGGTkY9haBTTwYtOSWTnhJJd9DlCQb40F0fiNVz7WzSlelyEORrevOcWb4in_OSHwIQyrDysIca1NppubvXkTlnuiNhXMwfrsy6OJGnD7o?purpose=inline)

[dribbble.com](https://dribbble.com/shots/27276335-E-Commerce-Checkout-Page-with-AI-Chat-Assistant?utm_source=chatgpt.com)

I recommend calling it **FitBuddy AI**.

It should be available on every customer storefront page, in the bottom-right corner.

### **What FitBuddy AI should do**

| Customer question                   | Expected response                       |
| ----------------------------------- | --------------------------------------- |
| Which protein products do you sell? | Recommend available catalogue items     |
| What's your cheapest product?       | Check product prices                    |
| Is the shaker available?            | Check live stock                        |
| Where is my order?                  | Retrieve authenticated customer's order |
| How can I return a product?         | Explain configured return policy        |
| I need assistance                   | Offer support ticket creation           |

**Important:** Keep the chatbot focused on shopping and customer support. It must not invent product benefits, medical claims, supplement dosages or order statuses.

### **Gemini integration architecture**

**FitBuddy AI - React chat widget**

**Express API -&#x20;**`/api/chat`

Authentication, rate limits, context filtering

**Gemini API**

Server-side API integration

**Response to customer**

Use Google's official [Gemini API documentation](https://ai.google.dev/gemini-api/docs/get-started?;authuser=00\&lang=node\&utm_source=chatgpt.com) and Node.js SDK `@google/genai`. The current getting-started documentation demonstrates `gemini-3.8-flash`.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://ai.google.dev\&sz=32)

Google AI+1



Keep `GEMINI_API_KEY` exclusively in the backend `.env`. Never put it in React's `VITE_` variables.

# **3. The exact Antigravity implementation prompt**

This is the prompt I'd give your coding agent. It is designed specifically around your existing implementation, not a fresh project.

# FITOPS LITE - STOREFRONT REDESIGN + GEMINI AI + CONNECTED ADMIN

Act as a senior MERN full-stack engineer, UI/UX designer and AI integration engineer.

You are modifying an EXISTING working project. Do not rebuild it from scratch.

## 1. FIRST: INSPECT EXISTING PROJECT

Read:

- Progress.md
- Documentation.md
- README.md
- Existing client and server source code.

Inspect existing routes, components, API services, database models and authentication.

IMPORTANT:

- Preserve existing backend functionality.
- Do not replace working authentication.
- Do not duplicate existing API endpoints.
- Do not remove existing customer support functionality.
- Reuse existing components and API services wherever possible.
- Do not modify working tests unnecessarily.
- Work incrementally and run tests after changes.

## 2. STOREFRONT REDESIGN

Reference website:\
[https://www.sthiroot.com/](https://www.sthiroot.com/)

Create a premium fitness and wellness e-commerce shopping experience inspired by its layout and shopping experience.

Do not copy its logo, branding, proprietary assets or exact content.

### Design direction

- Premium fitness and wellness aesthetic.
- White/off-white background.
- Emerald green primary accents.
- Dark navy typography.
- Large product photography.
- Clean typography.
- Responsive design.
- Professional navigation.
- Modern product cards.
- Smooth, subtle animations.

### Homepage structure

1. Announcement bar.
2. Header with logo, navigation, search, account and cart.
3. Large hero banner with fitness-focused imagery.
4. Shop by category:
   - Protein
   - Supplements
   - Fitness Equipment
   - Accessories
   - Wellness Programs
5. Featured products.
6. Best sellers.
7. Promotional banners.
8. Why choose us section.
9. Customer testimonials using clearly identified demo content.
10. FAQ.
11. Footer.

### Shopping functionality

Preserve and improve:

- Product search.
- Category filters.
- Price filters.
- Stock availability.
- Product detail page.
- Add to cart.
- Cart quantity controls.
- Checkout.
- My Orders.
- Order tracking.

All product information, prices and stock must come from the existing backend.

Do not hardcode duplicate product data in React.

### Product cards

Each card should display:

- Product image.
- Product name.
- Category.
- Price.
- Stock status.
- Short description.
- Add to Cart button.
- View Details action.

Use existing image URLs when available. If products lack images, create attractive local placeholder artwork or use appropriate royalty-free assets. Never display broken image URLs.

## 3. CUSTOMER SUPPORT

Preserve the existing Raise a Ticket functionality.

Improve the support experience:

- New Ticket button.
- Ticket category.
- Subject.
- Description.
- Related order selection.
- Ticket status.
- Customer reply thread.
- Ticket history.

All tickets must use existing backend endpoints.

When a customer creates a ticket, it must appear in the existing admin support ticket management page.

Admin should be able to:

- View tickets.
- Reply.
- Change priority.
- Update status.
- Resolve tickets.

## 4. FITBUDDY AI - GEMINI CHATBOT

Add a floating AI shopping assistant on the bottom-right corner of every customer-facing storefront page.

### UI requirements

- Floating emerald green circular chat button.
- Bottom-right positioning.
- Modern chat window.
- Minimize and close controls.
- Welcome message.
- Typing indicator.
- Chat history during the current session.
- Suggested questions.
- Mobile responsive layout.

Assistant name: FitBuddy AI.

Welcome message:

"Hi! I'm FitBuddy AI. I can help you discover products, check availability, understand your orders and get support. What are you looking for today?"

Suggested questions:

- Recommend a fitness product.
- Show available protein products.
- Check my order.
- How can I contact support?

### Backend Gemini integration

Use the official Google Gemini Node.js SDK:

@google/genai

Use model:\
gemini-3.8-flash

Create:

- server/src/services/chatbot.service.js
- server/src/controllers/chatbot.controller.js
- server/src/routes/chatbot.routes.js
- client/src/components/FitBuddyChat.jsx

Create POST endpoint:

/api/chat

Store GEMINI_API_KEY only in server environment variables.

Never expose the API key in frontend code.

### Chatbot capabilities

The chatbot should:

1. Read product information from MongoDB through controlled service functions.
2. Recommend only existing active products.
3. Check actual product availability.
4. Answer questions using actual catalogue information.
5. Explain configured shipping and return policies.
6. Retrieve only the authenticated customer's own orders.
7. Offer support ticket creation.
8. Clearly identify itself as an AI assistant.

### Security

- Validate incoming messages using Zod.
- Rate-limit chat requests.
- Limit message length.
- Limit conversation history.
- Never expose customer information to unauthenticated users.
- Never allow the chatbot to query arbitrary MongoDB collections.
- Do not allow the model to independently change orders or inventory.
- Require explicit customer confirmation before creating a support ticket.
- Handle Gemini quota errors and API failures gracefully.
- Never log API keys or sensitive customer data.

Provide a fallback message when Gemini is unavailable.

## 5. ADMIN PANEL IMPROVEMENTS

Keep the existing admin panel and connect all pages to real backend APIs.

Improve the UI to include:

### Dashboard

- Total revenue.
- Total orders.
- Pending orders.
- Total customers.
- Low-stock products.
- Recent orders.
- Sales overview.

### Products

- Create.
- Edit.
- Delete/restore.
- Search.
- Stock management.

### Orders

- View all orders.
- Order details.
- Customer information.
- Payment status.
- Update order status.

### Customers

- Customer listing.
- Customer profile.
- Order history.
- Onboarding status.

### Support

- All customer tickets.
- Replies.
- Priority management.
- Ticket resolution.

### Notifications

- WhatsApp configuration status.
- Notification history.
- Test notification.

### Chatbot management

- Enable/disable chatbot.
- View chatbot service health.
- Configure safe system instructions.
- Show request/error counts if implemented.

Never expose the Gemini API key in the admin frontend.

## 6. CONNECT EVERYTHING

The customer and admin applications must use the same MongoDB database and existing Express API.

Required workflow:

Customer registers\
→ Browses products\
→ Adds products to cart\
→ Places order\
→ Backend validates price and stock\
→ Order is stored\
→ Inventory updates\
→ Admin sees the new order\
→ Customer can track order\
→ Customer can raise a ticket\
→ Admin can reply\
→ Customer sees the reply.

The Gemini assistant should use the same backend catalogue and authenticated customer context.

## 7. TECHNICAL REQUIREMENTS

Frontend:

- React.
- Vite.
- Tailwind CSS.
- React Router.
- Existing API client and authentication context.

Backend:

- Express.
- MongoDB/Mongoose.
- Existing authentication middleware.
- Existing validation and error handling.
- Google Gemini SDK.

Infrastructure:

- Preserve Docker configuration.
- Preserve both API instances.
- Preserve Nginx load balancing.
- Ensure frontend routes work with SPA fallback.

## 8. TESTING

Run:

- Existing backend automated tests.
- Frontend production build.
- Authentication tests.
- Customer/admin authorization tests.
- Product and order integration tests.
- Support ticket integration tests.
- Chatbot mock tests.
- Gemini API test if credentials are available.
- Docker Compose validation.

Do not claim live Gemini integration unless a real API request succeeds.

## 9. IMPLEMENTATION PROCESS

Work in this order:

Phase 1: Inspect existing source and identify reusable components.

Phase 2: Redesign storefront homepage and product cards.

Phase 3: Improve product details and shopping experience.

Phase 4: Improve support ticket interface.

Phase 5: Integrate FitBuddy AI and backend Gemini service.

Phase 6: Improve admin dashboard and verify all connections.

Phase 7: Run regression tests and production build.

Phase 8: Provide updated Progress.md.

After each phase:

- List changed files.
- Explain implementation.
- Run relevant tests.
- Report failures honestly.

## FINAL SUCCESS CRITERIA

The application must have:

1. Premium customer shopping interface.
2. Working product catalogue.
3. Working cart and orders.
4. Customer support ticket system.
5. Floating Gemini-powered FitBuddy AI.
6. Connected admin dashboard.
7. Shared backend and database.
8. No exposed API secrets.
9. Successful production build.
10. No broken existing functionality.

Prioritize a complete, working and visually polished experience over unnecessary new features.

## **4. Fix your localhost:8080 problem first**

I noticed your fourth screenshot shows:



Connection refused

`localhost:8080`



Your `Progress.md` identifies the likely reason: Docker Desktop's Linux engine wasn't running. Your Docker configuration exists, but the containers have not been started and verified.&#x20;

Progress.md



Do this before testing the redesigned app.

**Step 1. Start Docker Desktop** on Windows and wait until the engine is running.

**Step 2. Open PowerShell in your project directory.**

```powershell
docker info
```

**Step 3. Check your root&#x20;**`.env`**&#x20;file.**

If missing, copy the example:

```powershell
Copy-Item .env.example .env
```

Fill in the required secrets with secure random values. Don't reuse your development credentials.

**Step 4. Start the application.**

```powershell
docker compose up -d --build
```

**Step 5. Seed the database.**

```powershell
docker compose exec api1 npm run seed
```

**Step 6. Check containers.**

```powershell
docker compose ps
```

Then open:

[FitOps Lite - Docker application](http://localhost:8080?utm_source=chatgpt.com)

If it still fails:

```powershell
docker compose logs --tail=100
```

Don't expose `.env` contents in screenshots or GitHub.

## **5. Gemini API setup**

[File:Google Gemini icon 2025.svg - Wikimedia Commons](https://images.openai.com/static-rsc-4/iuNUwqpDiCY77VBbwEN5J472UDWwsUAqVJiPcKYI3vlMWsqKjak2e7ZEZzC6eL7BLifxqsoBEIDUJBwz-P0kgPaCY4OITLBPCcF-IzYHBMNDogFuXIu8CJuqEqPm_4KmZKqG35AfFroi-69wFADJbUFAHXDzVxRFiZY-R5TDALQ?purpose=inline)

**Google AI Studio**

[Create your Gemini API key](https://aistudio.google.com/apikey?utm_source=chatgpt.com)

Check available models, quotas and current free-tier limits.

Add to `server/.env`:

```env
GEMINI_API_KEY=your_api_key_here
GEMINI_MODEL=gemini-3.8-flash
```

For Docker, pass these through the root environment configuration as required by your existing Compose setup. Never commit the key.

## **6. What I want you to finish tonight**

My priority ranking:

| Task                                 | Priority |
| ------------------------------------ | -------- |
| Fix Docker and localhost:8080        | Critical |
| Redesign customer storefront         | Critical |
| Keep support ticket workflow         | Critical |
| Add FitBuddy AI                      | High     |
| Verify admin connectivity            | Critical |
| Gemini live API test                 | High     |
| Improve animations and minor styling | Low      |

**One strategic suggestion:** Your current product catalogue has fitness products, while STHIROOT's public storefront emphasizes wellness programs, product categories and customer transformations. Borrow its shopping structure, not its exact business content.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://www.sthiroot.com\&sz=32)

Sthiroot



I would much rather see you demonstrate one complete journey - product purchase, admin order visibility, AI product assistance and customer support - than ten disconnected features.

**Your strongest interview demo is going to be this:**

Customer buys a product → admin sees the order instantly → customer asks FitBuddy about the order → customer raises a ticket → admin replies → customer sees the response.

That's a complete business workflow. And that's exactly what you want the startup to see.