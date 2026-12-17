import { Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PassportStrategy } from "@nestjs/passport";
import { ExtractJwt, Strategy } from "passport-jwt";
import { UsersService } from "../../users/users.service";

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private readonly users: UsersService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>("JWT_SECRET"),
      algorithms: ["HS256"],
      issuer: "trustfirst-lite",
      audience: "trustfirst-lite-api",
    });
  }
  async validate(payload: { sub?: unknown }) {
    if (!Number.isInteger(payload.sub) || Number(payload.sub) < 1)
      throw new UnauthorizedException("Invalid token subject.");
    // Read the current role from the database; token claims cannot grant a role.
    return this.users.findSafe(Number(payload.sub));
  }
}
