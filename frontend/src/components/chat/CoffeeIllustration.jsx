import { useId } from 'react';

export default function CoffeeIllustration() {
  const id = useId();
  return (
    <svg className="coffee-illustration" viewBox="0 0 360 238" aria-hidden="true">
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor="#fff9ed" /><stop offset="1" stopColor="#e9cbb0" />
        </linearGradient>
      </defs>
      <circle cx="183" cy="119" r="102" fill="#efdbc5" />
      <circle cx="183" cy="119" r="92" fill="none" stroke="#dfbea0" />
      <g fill="none" stroke="#aa8063" strokeLinecap="round" strokeWidth="2.4" opacity=".66">
        <path d="M162 83c-12-12 7-18 3-30-1-3-4-6-7-8" />
        <path d="M184 77c-11-11 8-18 5-31-1-5-4-9-7-12" />
        <path d="M206 83c-9-10 7-16 4-27-1-3-3-5-6-7" />
      </g>
      <ellipse cx="188" cy="190" rx="104" ry="14" fill="#977055" opacity=".13" />
      <ellipse cx="182" cy="181" rx="100" ry="21" fill="#e3c2a5" stroke="#b48865" />
      <ellipse cx="182" cy="175" rx="100" ry="20" fill="#fff1df" stroke="#b48865" />
      <ellipse cx="182" cy="176" rx="70" ry="12" fill="#eed7bf" stroke="#d5af90" />
      <path d="M242 113c12-9 39-10 46 3 7 14-13 34-36 34l-5-11c19-1 32-13 28-18-3-5-14-3-24 2Z" fill="#f9e9d3" stroke="#a97955" strokeWidth="2" />
      <path d="M107 108c6 51 23 70 70 70s70-21 77-70Z" fill={'url(#' + id + ')'} stroke="#a97955" strokeWidth="1.6" />
      <path d="M119 130c8 21 18 31 34 35" fill="none" stroke="#fff9ef" strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="181" cy="108" rx="74" ry="24" fill="#fff5e6" stroke="#ad805e" strokeWidth="1.6" />
      <ellipse cx="181" cy="108" rx="66" ry="18.5" fill="#a3623f" />
      <ellipse cx="181" cy="107" rx="59" ry="15.4" fill="#bc8052" stroke="#e8ae7b" />
      <path d="M181 120c-6-4-28-9-27-15 1-5 17-6 27 1 10-7 26-6 27-1 1 6-21 11-27 15Z" fill="#fce4c4" />
      <path d="M181 116c-6-3-19-8-16-10 2-2 10 0 16 4 6-4 14-6 16-4 3 2-10 7-16 10Z" fill="#daa273" />
      <g fill="#aa6d47" stroke="#815039">
        <ellipse cx="293" cy="179" rx="10" ry="5.6" transform="rotate(-26 293 179)" />
        <ellipse cx="309" cy="187" rx="8.7" ry="5.4" transform="rotate(25 309 187)" />
      </g>
      <path d="M286 183c4-2 7-5 13-7m4 8c4 0 8 4 13 5" stroke="#edd0ab" fill="none" strokeLinecap="round" />
    </svg>
  );
}
