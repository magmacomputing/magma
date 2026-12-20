# Security Policy

## Supported Versions

The following table lists the versions of Magma projects that currently receive security updates:

| Package | Version | Supported |
| ------- | ------- | --------- |
| `tempo-kit` | `5.x` | :white_check_mark: |
| `@magmacomputing/tempo` | `< 5.0` (including `4.x`, EOL) | :x: |
| `tempo-fns` | `2.x` / `1.x` | :white_check_mark: |
| `@tempo-kit/plugin-*` | Latest major | :white_check_mark: |

**Supported Node.js runtime baseline:** `^22.18.0 || ^24.11.0 || >=26.0.0`.

## Reporting a Vulnerability

We take the security of Magma Computing projects — including `tempo-kit`, `tempo-fns`, and `@tempo-kit/plugin-*` packages — seriously. If you believe you have discovered a security vulnerability, please follow responsible disclosure guidelines.

### How to Report

**Do NOT report security vulnerabilities through public GitHub issues.**

Instead, please report security issues by emailing our security team at:
`security@magmacomputing.com.au`

Alternatively, you may submit a private security advisory through the **Security** tab of our GitHub repository: [Submit Security Advisory](https://github.com/magmacomputing/magma/security/advisories/new).

### What to Include

To help us investigate and resolve the issue quickly, please include:
- A detailed description of the vulnerability and potential impact.
- Step-by-step instructions or proof-of-concept (PoC) code to reproduce the issue.
- The package name and version affected (e.g. `tempo-kit@5.3.0`, `tempo-fns@2.0.0`, or `@tempo-kit/plugin-geo@3.1.0`).
- Any potential mitigations or suggested fixes.

### Response Timeline

- **Acknowledgement:** We will acknowledge receipt of your vulnerability report within **48 hours**.
- **Assessment & Fix:** We aim to assess and patch verified vulnerabilities within **7 business days**.
- **Public Disclosure:** Public advisories and patched releases will be coordinated with the reporter after a fix is verified and deployed.

Thank you for helping keep the open-source ecosystem secure!
