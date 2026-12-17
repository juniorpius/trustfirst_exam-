import { registerDecorator, ValidationOptions } from "class-validator";
export function MaxByteLength(
  max: number,
  options?: ValidationOptions,
): PropertyDecorator {
  return (object, propertyName) =>
    registerDecorator({
      name: "maxByteLength",
      target: object.constructor,
      propertyName: String(propertyName),
      constraints: [max],
      options,
      validator: {
        validate: (value: unknown) =>
          typeof value === "string" && Buffer.byteLength(value, "utf8") <= max,
        defaultMessage: () =>
          `${String(propertyName)} must not exceed ${max} UTF-8 bytes.`,
      },
    });
}
