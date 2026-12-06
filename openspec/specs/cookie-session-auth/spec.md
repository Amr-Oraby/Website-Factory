# cookie-session-auth Specification

## Purpose

Manages user authentication tokens, safe user metadata, and guest cart tokens in browser cookies so that client components, server components, and route middleware share a single session source without BFF route handlers.

## Requirements

### Requirement: Client-side session cookie persistence
The authentication layer SHALL store and clear the user access token and safe user data in standard browser cookies with `SameSite=Lax` and `Path=/`.

#### Scenario: Storing a session after login
- **WHEN** a login or registration response returns a valid access token and user object
- **THEN** the access token and user data are saved in cookies, any existing guest token cookie is removed, and subsequent requests attach `Authorization: Bearer <token>`

#### Scenario: Clearing a session on logout
- **WHEN** the user logs out
- **THEN** the access token and user data cookies are removed from the browser

### Requirement: Automatic session cleanup on unauthorized responses
When an authenticated client request receives HTTP `401 Unauthorized`, the client SHALL clear the stored session cookies and redirect the user to the localized login page without triggering redirect loops.

#### Scenario: Expired token during API call
- **WHEN** a client API request receives HTTP `401` and auth redirect is not skipped
- **THEN** the session cookies are cleared and the browser navigates to `/{locale}/login?error=session_expired`

#### Scenario: Unauthorized on login screen
- **WHEN** a `401` occurs while the user is already on the login page or calling the login endpoint
- **THEN** no redirect loop is triggered

### Requirement: Middleware and server component session visibility
Route middleware and server-rendered pages SHALL read the same `access_token` cookie set by the client to enforce protected routes and fetch authenticated server data.

#### Scenario: Unauthenticated visitor accesses protected route
- **WHEN** a visitor without a valid `access_token` cookie requests a protected route such as `/ar/profile`
- **THEN** route middleware redirects the visitor to `/ar/login`

#### Scenario: Authenticated visitor accesses guest-only route
- **WHEN** a visitor with a valid `access_token` cookie requests `/en/login`
- **THEN** route middleware redirects the visitor to `/en`

### Requirement: Guest token fallback for unauthenticated cart requests
When an unauthenticated user interacts with guest-supported endpoints such as cart, the client SHALL generate and persist a `guest_token` cookie and attach it to the request.

#### Scenario: Guest adds item to cart
- **WHEN** an unauthenticated user sends a request to a `cart` endpoint
- **THEN** a `guest_token` cookie is created if absent and sent with the request
