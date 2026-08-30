require('dotenv').config();
const nodemailer = require('nodemailer');

const createEmailTransporter = () => {
    // 1. If App Password (EMAIL_PASS) is defined, use standard Gmail authentication
    if (process.env.EMAIL_PASS) {
        return nodemailer.createTransport({
            service: 'gmail',
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASS,
            },
        });
    }

    // 2. If OAuth2 credentials are defined
    if (process.env.CLIENT_ID && process.env.CLIENT_SECRET && process.env.REFRESH_TOKEN) {
        return nodemailer.createTransport({
            service: 'gmail',
            auth: {
                type: 'OAuth2',
                user: process.env.EMAIL_USER,
                clientId: process.env.CLIENT_ID,
                clientSecret: process.env.CLIENT_SECRET,
                refreshToken: process.env.REFRESH_TOKEN,
            },
        });
    }

    return null;
};

const transporter = createEmailTransporter();

if (transporter) {
    transporter.verify((error) => {
        if (error) {
            console.warn('⚠️ Email server authentication warning:', error.message || error);
        } else {
            console.log('✅ Email server is ready to send messages');
        }
    });
} else {
    console.warn('⚠️ Email service notice: No valid credentials (EMAIL_PASS or OAuth2) configured in .env');
}

// Function to send email
const sendEmail = async (to, subject, text, html) => {
    if (!transporter) {
        console.warn('⚠️ Email not sent: Transporter is not configured with valid credentials.');
        return;
    }
    try {
        const info = await transporter.sendMail({
            from: `"Your Name" <${process.env.EMAIL_USER}>`,
            to,
            subject,
            text,
            html,
        });

        console.log('Message sent: %s', info.messageId);
    } catch (error) {
        console.error('Error sending email:', error.message || error);
    }
};

async function sendRegistration(userEmail, name) {
    const subject = `Welcome to the App`;
    const text = `Welcome ${name}, thanks for registering!`;
    const html = `<h1>Welcome ${name}</h1><p>Thanks for registering!</p>`;
    await sendEmail(userEmail, subject, text, html);
}

async function sendTransactionEmail({ to, amount, transactionId, type = "transfer", fromUserEmail, toUserEmail }) {
    if (!to) return;
    const subject = `Transaction Alert: ${type.toUpperCase()} of ₹${amount}`;
    const text = `Transaction ID: ${transactionId}\nType: ${type}\nAmount: ₹${amount}\nFrom: ${fromUserEmail || "N/A"}\nTo: ${toUserEmail || "N/A"}`;
    const html = `
        <div style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
            <h2 style="color: #2c3e50;">Transaction Notification</h2>
            <p><strong>Transaction ID:</strong> ${transactionId}</p>
            <p><strong>Type:</strong> ${type}</p>
            <p><strong>Amount:</strong> ₹${amount}</p>
            <p><strong>From:</strong> ${fromUserEmail || "N/A"}</p>
            <p><strong>To:</strong> ${toUserEmail || "N/A"}</p>
            <hr />
            <p style="font-size: 12px; color: #7f8c8d;">This is an automated notification from Banking App.</p>
        </div>
    `;
    await sendEmail(to, subject, text, html);
}

module.exports = { transporter, sendEmail, sendRegistration, sendTransactionEmail };
 