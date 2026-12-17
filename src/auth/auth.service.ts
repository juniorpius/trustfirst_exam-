import { Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import * as bcrypt from "bcrypt";
import { randomBytes } from "node:crypto";
import { PrismaService } from "../prisma/prisma.service";
import { safeUserSelect } from "../users/users.service";
import { RegisterDto } from "./dto/register.dto";
import { LoginDto } from "./dto/login.dto";

@Injectable()
export class AuthService {
  private readonly dummyHash: string;
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {
    this.dummyHash = bcrypt.hashSync(
      randomBytes(24).toString("hex"),
      this.config.getOrThrow<number>("BCRYPT_ROUNDS"),
    );
  }
  async register(dto: RegisterDto) {
    const password = await bcrypt.hash(
      dto.password,
      this.config.getOrThrow<number>("BCRYPT_ROUNDS"),
    );
    return this.prisma.user.create({
      data: { name: dto.name, email: dto.email, role: dto.role, password },
      select: safeUserSelect,
    });
  }
  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    const matches = await bcrypt.compare(
      dto.password,
      user?.password ?? this.dummyHash,
    );
    if (!user || !matches)
      throw new UnauthorizedException("Invalid email or password.");
    const { password: _password, ...safeUser } = user;
    const accessToken = await this.jwt.signAsync({ sub: user.id });
    return { accessToken, user: safeUser };
  }
}
