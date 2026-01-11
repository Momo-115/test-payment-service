/**
 * JwtGuard - Request Authentication Guard
 * 
 * Protects routes by validating JWT tokens.
 * Uses @acme/auth-lib internally but exposes a different API surface
 * than billing-service's AuthMiddleware.
 * 
 * Note: This is the same underlying auth mechanism as billing-service,
 * just with different naming conventions (Guard vs Middleware).
 */

import { Request, Response, NextFunction } from 'express';
import {
  TokenVerifier,
  createTokenVerifier,
  ClaimsMapper,
  PolicyEngine,
  UserContext,
  ResourceType,
  Action,
} from '@acme/auth-lib';

/**
 * Request with attached principal (user context)
 */
export interface GuardedRequest extends Request {
  principal: UserContext;
}

/**
 * Guard configuration options
 */
export interface GuardOptions {
  /** Skip auth for these paths */
  excludePaths?: string[];
  /** Custom error handler */
  onUnauthorized?: (res: Response) => void;
}

/**
 * JwtGuard validates bearer tokens and attaches user principal to requests.
 * 
 * Different from billing-service's AuthMiddleware:
 * - Uses "principal" instead of "user"
 * - Uses "Guard" pattern instead of "Middleware" pattern
 * - Exposes checkAccess() instead of authorize()
 */
export class JwtGuard {
  private verifier: TokenVerifier;
  private claimsMapper: ClaimsMapper;
  private policyEngine: PolicyEngine;
  private options: GuardOptions;

  constructor(options: GuardOptions = {}) {
    this.verifier = createTokenVerifier();
    this.claimsMapper = new ClaimsMapper();
    this.policyEngine = new PolicyEngine();
    this.options = options;
  }

  /**
   * Express middleware that guards routes
   */
  guard() {
    return (req: Request, res: Response, next: NextFunction): void => {
      // Check exclusions
      if (this.options.excludePaths?.some((p) => req.path.startsWith(p))) {
        next();
        return;
      }

      const token = this.extractToken(req);
      if (!token) {
        this.handleUnauthorized(res, 'No token provided');
        return;
      }

      const result = this.verifier.verify(token);
      if (!result.valid || !result.token) {
        this.handleUnauthorized(res, result.error || 'Invalid token');
        return;
      }

      // Attach principal to request
      const principal = this.claimsMapper.mapToUserContext(result.token, token);
      (req as GuardedRequest).principal = principal;

      next();
    };
  }

  /**
   * Check if principal has access to perform action on resource
   */
  checkAccess(
    principal: UserContext,
    resource: ResourceType,
    action: Action
  ): boolean {
    return this.policyEngine.checkPermission({
      user: principal,
      resource,
      action,
    }).allowed;
  }

  /**
   * Create middleware that requires specific access
   */
  requireAccess(resource: ResourceType, action: Action) {
    return (req: Request, res: Response, next: NextFunction): void => {
      const guardedReq = req as GuardedRequest;
      
      if (!guardedReq.principal) {
        this.handleUnauthorized(res, 'Not authenticated');
        return;
      }

      if (!this.checkAccess(guardedReq.principal, resource, action)) {
        res.status(403).json({
          error: 'AccessDenied',
          message: `Insufficient permissions for ${action} on ${resource}`,
        });
        return;
      }

      next();
    };
  }

  /**
   * Check if principal has any of the specified roles
   */
  hasRole(principal: UserContext, ...roles: string[]): boolean {
    return roles.some((role) => principal.roles.includes(role));
  }

  /**
   * Extract bearer token from request
   */
  private extractToken(req: Request): string | null {
    const authHeader = req.headers.authorization;
    if (!authHeader) return null;

    if (authHeader.startsWith('Bearer ')) {
      return authHeader;
    }

    return null;
  }

  /**
   * Handle unauthorized requests
   */
  private handleUnauthorized(res: Response, message: string): void {
    if (this.options.onUnauthorized) {
      this.options.onUnauthorized(res);
    } else {
      res.status(401).json({
        error: 'Unauthorized',
        message,
      });
    }
  }
}

/**
 * Default guard instance
 */
export const jwtGuard = new JwtGuard();

/**
 * Convenience middleware export
 */
export const guardMiddleware = jwtGuard.guard();
