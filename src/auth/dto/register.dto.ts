import { ApiProperty } from "@nestjs/swagger";
import { Role } from "../../generated/prisma/client";
import { IsIn, IsNotEmpty, IsString, MaxLength } from "class-validator";
import { trim } from "../../common/normalization";
import { LoginDto } from "./login.dto";

export class RegisterDto extends LoginDto {
  @ApiProperty({ example: "Pius", maxLength: 100 })
  @trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @ApiProperty({
    enum: [Role.BUYER, Role.SELLER],
    example: Role.SELLER,
    description: "Public registration never permits ADMIN.",
  })
  @IsIn([Role.BUYER, Role.SELLER], { message: "role must be BUYER or SELLER." })
  role!: Role;
}
