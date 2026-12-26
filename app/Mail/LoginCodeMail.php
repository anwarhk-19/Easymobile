<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/** The 6-digit sign-in code, sent by email. Sent immediately (not queued) so it arrives while the user waits. */
class LoginCodeMail extends Mailable
{
    use Queueable;

    public function __construct(public string $code, public int $minutes) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: "{$this->code} is your ".config('app.name').' sign-in code');
    }

    public function content(): Content
    {
        return new Content(view: 'mail.login-code');
    }
}
