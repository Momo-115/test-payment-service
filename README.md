# ACME Payments Service

Payment processing and transaction management service for the ACME platform.

## Overview
This service is responsible for creating and managing payment intents, capturing payments, and handling refunds.

## What it contains (high level)
- HTTP API for payment operations
- Internal payment workflow logic
- Mapping from shared invoice/contract shapes into payment-domain inputs
- Authentication and authorization enforcement at the API boundary
- Utility functions for billing-related calculations used by payments

## Dependencies (high level)
- Shared contract definitions package (request/response types used across services)
- Shared authentication/authorization library

## Notes for contributors
- Keep mapping logic centralized and avoid duplicating contract definitions.
- Ensure mutating endpoints enforce authorization consistently.
