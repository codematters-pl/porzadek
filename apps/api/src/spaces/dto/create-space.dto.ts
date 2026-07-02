import { ApiProperty } from "@nestjs/swagger";
import { IsString, MaxLength, MinLength } from "class-validator";

export class CreateSpaceDto {
  @ApiProperty({ example: "Dom" })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name: string;
}
