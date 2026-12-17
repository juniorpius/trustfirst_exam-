import { applyDecorators } from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
} from "@nestjs/swagger";
import { Role } from "../../generated/prisma/client";
import { Public } from "./public.decorator";
import { Roles } from "./roles.decorator";

interface EndpointOptions {
  summary: string;
  description: string;
  roles?: Role[];
  public?: boolean;
  status?: number;
  example?: Record<string, unknown> | unknown[];
}

// Shared documentation keeps every endpoint's error format and access rules clear.
export function ApiEndpoint(options: EndpointOptions) {
  const status = options.status ?? 200;
  const access = options.public
    ? "Public; no token required."
    : `JWT required. Roles: ${options.roles?.join(", ") ?? "BUYER, SELLER, ADMIN"}.`;
  return applyDecorators(
    ApiOperation({
      summary: options.summary,
      description: `${options.description}\n\n${access}`,
    }),
    ...(options.public ? [Public()] : [ApiBearerAuth("jwt")]),
    ...(options.roles ? [Roles(...options.roles)] : []),
    ApiResponse({
      status,
      description:
        status === 204 ? "Deleted; no response body." : "Successful operation.",
      ...(options.example ? { schema: { example: options.example } } : {}),
    }),
    ...([400, 401, 403, 404, 409, 429, 500] as const).map((code) => {
      const errors = {
        400: ["Bad Request", "Invalid input or invalid business operation."],
        401: ["Unauthorized", "Missing, invalid or expired bearer token."],
        403: ["Forbidden", "You are not authorized to perform this action."],
        404: ["Not Found", "Record not found."],
        409: ["Conflict", "Duplicate record or conflicting state."],
        429: [
          "Too Many Requests",
          "Too many authentication requests. Try again later.",
        ],
        500: ["Internal Server Error", "An unexpected error occurred."],
      };
      return ApiResponse({
        status: code,
        description: errors[code][1],
        schema: {
          example: {
            statusCode: code,
            message: errors[code][1],
            error: errors[code][0],
          },
        },
      });
    }),
  );
}

export const ApiId = (name = "id") =>
  ApiParam({
    name,
    type: Number,
    example: 1,
    description: `Positive integer ${name === "id" ? "resource" : name} identifier returned by a create or list endpoint.`,
  });
