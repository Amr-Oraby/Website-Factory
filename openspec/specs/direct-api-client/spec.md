# direct-api-client Specification

## Purpose

Enables browser and server components to communicate directly with the configured backend REST API without an intermediate proxy layer, while consistently forwarding locale, authentication credentials, and error payloads.

## Requirements

### Requirement: Direct backend request routing
The client and server request layers SHALL send HTTP requests directly to the configured public backend API base URL using relative endpoint paths.

#### Scenario: Successful JSON request
- **WHEN** a component requests an endpoint such as `products?page=1`
- **THEN** the request is sent directly to `<API_BASE_URL>/products?page=1` with `Accept: application/json` and parsed JSON is returned

#### Scenario: Missing base URL configuration
- **WHEN** a request is attempted without the backend API base URL configured
- **THEN** the request layer SHALL fail immediately with a clear configuration error

### Requirement: Automatic locale header propagation
Every outgoing API request SHALL include an `Accept-Language` header matching the active application locale (`ar` or `en`).

#### Scenario: Arabic locale request
- **WHEN** the active page locale is `ar` and an API request is sent
- **THEN** the request includes `Accept-Language: ar`

### Requirement: Multipart and empty response handling
The request layer SHALL support file uploads without breaking multipart boundaries and SHALL handle empty or `204 No Content` responses without JSON parse errors.

#### Scenario: Multipart file upload
- **WHEN** a request body contains multipart form data
- **THEN** the request layer omits a manual `Content-Type` header so the runtime generates the multipart boundary automatically

#### Scenario: Empty 204 response
- **WHEN** the backend responds with HTTP `204 No Content` or an empty response body
- **THEN** the request resolves cleanly with an empty object instead of throwing a parse error

### Requirement: Structured error propagation
When the backend returns a non-2xx HTTP status, the request layer SHALL throw an error containing the backend message, HTTP status code, and parsed error payload.

#### Scenario: Validation error from backend
- **WHEN** the backend responds with HTTP `422` and a JSON body containing a `message` field
- **THEN** the thrown error exposes that `message`, `status: 422`, and the response payload
