# Typst Viewer API Tests

This directory contains unit tests for the Typst Viewer API endpoints.

## Test Structure

- `render.test.js`: Tests for the `/api/render` endpoint

## Testing Approach

The tests use the following libraries:

- **Jest**: JavaScript testing framework
- **Supertest**: HTTP assertions for testing API endpoints
- **mock-fs**: File system mocking to avoid actual file operations

## Test Cases for `/api/render` Endpoint

1. **Missing Content Test**: Verifies that the endpoint returns a 400 status code when the content parameter is missing
2. **Successful Rendering Test**: Verifies that the endpoint correctly processes valid Typst content and returns SVG output
3. **Error Handling Test**: Verifies that the endpoint properly handles and reports rendering errors

## How to Run Tests

To run all tests:

```bash
npm test
```

To run a specific test file:

```bash
npx jest __tests__/render.test.js
```

## Mocking Strategy

The tests use several mocking strategies to isolate the code being tested:

1. **File System Mocking**: Uses `mock-fs` to create a virtual file system, preventing tests from creating actual files
2. **Child Process Mocking**: Mocks the `exec` function to simulate Typst compilation without actually running the Typst executable

This approach allows the tests to run quickly and reliably without depending on external resources or creating temporary files.