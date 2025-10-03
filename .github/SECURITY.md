# Security Policy

## Supported Versions

We release patches for security vulnerabilities in the following versions:

| Version | Supported          |
| ------- | ------------------ |
| 1.0.x   | :white_check_mark: |

## Reporting a Vulnerability

If you discover a security vulnerability, please follow these steps:

1. **Do not** create a public GitHub issue
2. Email us at [security@example.com] with details of the vulnerability
3. Include steps to reproduce the issue
4. We will respond within 48 hours

## Security Best Practices

### API Keys
- Never commit API keys to version control
- Use environment variables for all sensitive configuration
- Rotate API keys regularly
- Use least-privilege access for API keys

### Environment Variables
- Keep `.env` files in `.gitignore`
- Use different keys for development and production
- Never share API keys in chat, email, or documentation

### Dependencies
- Keep dependencies up to date
- Run `yarn audit` regularly
- Use `yarn audit --level moderate` in CI/CD

## Security Features

This project includes several security measures:

- Input validation with Zod schemas
- CORS protection
- Helmet security headers
- Environment variable validation
- No hardcoded secrets
- Secure HTTP client with timeouts
- Proper error handling without information leakage

