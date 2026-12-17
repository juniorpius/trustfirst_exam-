import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  UseGuards,
} from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { ThrottlerGuard } from "@nestjs/throttler";
import { ApiEndpoint } from "../common/decorators/api-endpoint.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { userExample } from "../common/examples";
import { AuthUser } from "../common/types";
import { UsersService } from "../users/users.service";
import { AuthService } from "./auth.service";
import { RegisterDto } from "./dto/register.dto";
import { LoginDto } from "./dto/login.dto";

@ApiTags("Authentication")
@UseGuards(ThrottlerGuard)
@Controller("auth")
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly users: UsersService,
  ) {}

  @Post("register")
  @ApiEndpoint({
    summary: "Register a buyer or seller",
    description:
      "Creates an account with a bcrypt password hash. Email addresses are trimmed and lowercased. ADMIN registration is forbidden.",
    public: true,
    status: 201,
    example: userExample,
  })
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto);
  }

  @Post("login")
  @HttpCode(200)
  @ApiEndpoint({
    summary: "Log in and obtain a JWT",
    description:
      "Copy accessToken into Swagger Authorize. Requests are rate limited by client IP. Tokens expire after the configured lifetime.",
    public: true,
    example: { accessToken: "eyJ...copy-the-full-token", user: userExample },
  })
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  @Get("me")
  @ApiEndpoint({
    summary: "View your own account",
    description:
      "Returns current account details, including your role. Password hashes are excluded.",
    example: userExample,
  })
  me(@CurrentUser() user: AuthUser) {
    return this.users.findSafe(user.id);
  }
}
