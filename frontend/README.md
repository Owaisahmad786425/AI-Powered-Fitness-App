# Paceform

React workout journal for the AI-Powered-Fitness-App microservices. Log workouts, search sessions, compare weekly totals, and explore sample coaching feedback. Device workouts stay in this browser. Sample data is read-only and separate from personal records.

## Run

Use Node 22.12 or newer. Run npm ci, then npm run dev. The preview runs at http://localhost:5173. Run npm test and npm run build to test and build. Publish the contents of dist at the root of any static host.

## Connect an account

Copy .env.example to .env for development. Set FITNESS_GATEWAY_URL to the Spring gateway, KEYCLOAK_ISSUER to the full realm URL, and KEYCLOAK_CLIENT_ID to a public client with standard flow and PKCE S256. Register the exact frontend root as a login and logout redirect and its origin as a web origin. In production, supply all three values as build-time environment variables. Both services need public HTTPS addresses. Allow the frontend origin and its Authorization and Content-Type headers in gateway CORS. Keep Gemini credentials on the AI service.

Account mode submits workouts to POST /api/activities and reads recommendations from /api/recommendations/user/{userId} and /api/recommendations/activity/{activityId}. The backend currently has no history-list endpoint. The journal caches confirmed saves on this browser separately for each account. Account history from other devices is unavailable here. Without service configuration the frontend opens as a device journal.
