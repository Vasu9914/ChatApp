import nodemailer from "nodemailer";

async function sendOtpEmail(toEmail, otp) {
  // Create a Nodemailer transporter

  let transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: "vasubhalani2005@gmail.com", 
      pass: "xkpd bynw wvzu atxr",
    },
  });

  let mailOptions = {
    from: '"ChatApp" <vasubhalani2005@gmail.com>', 
    to: toEmail,
    subject: "Your OTP Code",
    text: `Your OTP code is ${otp}. It will expire in 10 minutes.`,
  };

  let info = await transporter.sendMail(mailOptions);
  console.log("Message sent: %s", info.messageId);
}

export { sendOtpEmail };

