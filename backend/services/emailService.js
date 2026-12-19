import nodemailer from "nodemailer";

async function sendPasswordResetEmail(toEmail, resetLink) {
  try {
    const emailUser = process.env.EMAIL_USERNAME || process.env.EMAIL_USER;
    const emailPass = process.env.EMAIL_PASSWORD || process.env.EMAIL_PASS;

    if (!emailUser || !emailPass) {
      throw new Error(
        "Email credentials not configured. Set EMAIL_USERNAME/EMAIL_USER and EMAIL_PASSWORD in .env"
      );
    }

    let transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 587, // or 465
      secure: false, // true for 465, false for 587 (TLS)
      auth: {
        user: emailUser,
        pass: emailPass,
      },
      connectionTimeout: 10000, // 10s timeout
      greetingTimeout: 10000,
      socketTimeout: 10000,
    });

    const mailOptions = {
      from: `ChatApp Support <${emailUser}>`,
      to: toEmail,
      subject: "Reset your ChatApp password",
      text: `Open this link to reset your password: ${resetLink}. This link expires in 10 minutes.`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f5f5f5;">
          <div style="background-color: white; padding: 30px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
            <h2 style="color: #333; margin-bottom: 20px;">ChatApp - Password Reset</h2>
            <p style="color: #666; font-size: 16px;">Click the button below to create a new password.</p>
            <a href="${resetLink}" style="display: inline-block; padding: 12px 20px; color: white; background-color: #4CAF50; border-radius: 5px; text-decoration: none;">Reset Password</a>
            <p style="color: #666;">This link will expire in <strong>10 minutes</strong>.</p>
            <p style="color: #999; font-size: 12px; margin-top: 30px;">If you didn't request this, please ignore this email.</p>
          </div>
        </div>
      `,
    };

    const info = await transporter.sendMail(mailOptions);
    console.log("✅ Password reset email sent successfully:", info.messageId);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error("❌ Error sending password reset email:", error.message);
    throw error;
  }
}

export { sendPasswordResetEmail };

