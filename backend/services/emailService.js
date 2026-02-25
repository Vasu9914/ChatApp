import nodemailer from "nodemailer";

async function sendOtpEmail(toEmail, otp) {
  // Create a Nodemailer transporter

  let transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USERNAME,
      pass: process.env.EMAIL_PASSWORD,
    },
  });

  let mailOptions = {
    from: `"ChatApp" <${process.env.EMAIL_USERNAME}>`, 
    to: toEmail,
    subject: "Your OTP Code",
    text: `Your OTP code is ${otp}. It will expire in 10 minutes.`,
  };

  let info = await transporter.sendMail(mailOptions);
  console.log("Message sent: %s", info.messageId);
}

export { sendOtpEmail };

