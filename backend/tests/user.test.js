const User = require("../models/User");

describe("User Model", () => {
  const validUser = {
    name: "Test Customer",
    email: "Customer@Example.com",
    password: "StrongPassword123",
  };

  it("should create a valid customer with default values", () => {
    const user = new User(validUser);

    expect(user.name).toBe("Test Customer");
    expect(user.email).toBe("customer@example.com");
    expect(user.role).toBe("customer");
    expect(user.isActive).toBe(true);
    expect(user.password).toBe("StrongPassword123");
  });

  it("should reject a missing name", async () => {
    const user = new User({
      email: validUser.email,
      password: validUser.password,
    });

    await expect(user.validate()).rejects.toMatchObject({
      errors: { name: expect.anything() },
    });
  });

  it("should reject a missing email", async () => {
    const user = new User({
      name: validUser.name,
      password: validUser.password,
    });

    await expect(user.validate()).rejects.toMatchObject({
      errors: { email: expect.anything() },
    });
  });

  it("should reject a missing password", async () => {
    const user = new User({
      name: validUser.name,
      email: validUser.email,
    });

    await expect(user.validate()).rejects.toMatchObject({
      errors: { password: expect.anything() },
    });
  });

  it("should reject an invalid email address", async () => {
    const user = new User({
      ...validUser,
      email: "invalid-email",
    });

    await expect(user.validate()).rejects.toMatchObject({
      errors: { email: expect.anything() },
    });
  });

  it("should reject roles other than customer and admin", async () => {
    const user = new User({
      ...validUser,
      role: "superadmin",
    });

    await expect(user.validate()).rejects.toMatchObject({
      errors: { role: expect.anything() },
    });
  });

  it("should exclude the password from JSON output", () => {
    const user = new User(validUser);
    const result = user.toJSON();

    expect(result.password).toBeUndefined();
    expect(result.__v).toBeUndefined();
  });

  it("should exclude the password from default query selection", () => {
    expect(User.schema.path("password").options.select).toBe(false);
  });
});
