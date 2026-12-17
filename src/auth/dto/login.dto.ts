import { ApiProperty } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import { IsEmail, IsString, MaxLength, MinLength } from "class-validator";
import { normalizeEmail } from "../../common/normalization";
import { MaxByteLength } from "../../common/dto/max-byte-length";

export class LoginDto {
  @ApiProperty({ example: "pius@example.com", maxLength: 254 })
  @Transform(({ value }) =>
    typeof value === "string" ? normalizeEmail(value) : value,
  )
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @ApiProperty({
    example: "DemoPassword123!",
    minLength: 8,
    maxLength: 72,
    description:
      "8–72 characters; at most 72 UTF-8 bytes. Passwords are never trimmed.",
  })
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  @MaxByteLength(72)
  password!: string;
}
