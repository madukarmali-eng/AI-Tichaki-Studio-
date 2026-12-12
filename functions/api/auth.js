
export async function onRequestPost({ request, env }) {
  try {
    const { credential } = await request.json();

    if (!credential) {
      return Response.json(
        { success: false, message: "Credential missing" },
        { status: 400 }
      );
    }

    const response = await fetch(
      "https://oauth2.googleapis.com/tokeninfo?id_token=" +
      encodeURIComponent(credential)
    );

    if (!response.ok) {
      return Response.json(
        { success: false, message: "Google verification failed" },
        { status: 401 }
      );
    }

    const user = await response.json();

    if (
      user.aud !== env.GOOGLE_CLIENT_ID ||
      user.email_verified !== "true" ||
      !user.email ||
      Number(user.exp) <= Math.floor(Date.now() / 1000)
    ) {
      return Response.json(
        { success: false, message: "Invalid account" },
        { status: 401 }
      );
    }

    const email = user.email.toLowerCase();

    return Response.json({
      success: true,
      email,
      role: email === "madukarmali@gmail.com"
        ? "admin"
        : "user"
    });

  } catch (error) {
    return Response.json(
      { success: false, message: "Server error" },
      { status: 500 }
    );
  }
}
