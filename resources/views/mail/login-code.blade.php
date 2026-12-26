<!DOCTYPE html>
<html lang="en">
<body style="margin:0;background:#f8fafc;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px">
    <tr><td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px">
            <tr><td style="background:#0f6a5e;border-radius:16px 16px 0 0;padding:20px 24px;color:#ffffff;font-size:18px;font-weight:bold">{{ config('app.name') }}</td></tr>
            <tr><td style="padding:24px">
                <p style="margin:0 0 12px;font-size:15px">Your sign-in code is:</p>
                <p style="margin:0 0 16px;font-size:34px;font-weight:bold;letter-spacing:8px;color:#0d8573">{{ $code }}</p>
                <p style="margin:0 0 8px;font-size:14px;color:#475569">It expires in {{ $minutes }} minutes. Don’t share it with anyone — our team will never ask for it.</p>
                <p style="margin:16px 0 0;font-size:12px;color:#94a3b8">If you didn’t try to sign in, you can ignore this email.</p>
            </td></tr>
        </table>
    </td></tr>
</table>
</body>
</html>
