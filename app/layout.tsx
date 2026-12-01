import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
    title: "Promptsie — Teleprompter",
    description: "A calm n simple teleprompter for your next big moment.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
    return (
        <html lang="en">
            <body>{children}</body>
        </html>
    );
}
