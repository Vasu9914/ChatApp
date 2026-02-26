  import nodemailer from "nodemailer";

  async function sendOtpEmail(toEmail, otp) {
    try {
      
      if (!process.env.EMAIL_USERNAME || !process.env.EMAIL_PASSWORD) {
        throw new Error("Email credentials not configured. Set EMAIL_USERNAME and EMAIL_PASSWORD in .env");
      }

      
      let transporter = nodemailer.createTransporter({
        host: "smtp.gmail.com",
        port: 587, // or 465
        secure: false, // true for 465, false for 587 (TLS)
        auth: {
          user: process.env.EMAIL_USERNAME,
          pass: process.env.EMAIL_PASSWORD,
        },
        connectionTimeout: 10000, // 10s timeout
        greetingTimeout: 10000,
        socketTimeout: 10000,
      });


      let mailOptions = {
        from: `"ChatApp" <${process.env.EMAIL_USERNAME}>`, 
        to: toEmail,
        subject: "Your OTP Code",
        text: `Your OTP code is ${otp}. It will expire in 10 minutes.`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2>ChatApp - OTP Verification</h2>
            <p>Your one-time password (OTP) is:</p>
            <h1 style="color: #4CAF50; letter-spacing: 5px;">${otp}</h1>
            <p style="color: #666;">This OTP will expire in <strong>10 minutes</strong>.</p>
            <p style="color: #999; font-size: 12px;">If you didn't request this, please ignore this email.</p>
          </div>
        `,
      };

      let info = await transporter.sendMail(mailOptions);
      console.log(" OTP Email sent successfully:", info.messageId);
      return { success: true, messageId: info.messageId };
    } catch (error) {
      console.error(" Error sending OTP email:", error.message);
      throw error;
    }
  }

  export { sendOtpEmail };

