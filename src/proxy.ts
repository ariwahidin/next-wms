import { NextRequest, NextResponse } from 'next/server';

export function proxy(req: NextRequest) {

    const refreshToken = req.cookies.get('refresh_token')?.value;

    if (!refreshToken) {
        const url = new URL('/auth/login', req.nextUrl.origin);
        return NextResponse.redirect(url);
    }

    return NextResponse.next();
}

export const config = {
    matcher: [
        '/wms/:path*',
        '/mobile/:path*',
    ],
};
