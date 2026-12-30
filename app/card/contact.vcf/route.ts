import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { brand, email, phones, siteUrl, socialLinks } from '@/lib/site'

export const dynamic = 'force-static'

/** vCard lines may not exceed 75 octets; continuation lines start with a space. */
function fold(line: string) {
  const parts = [line.slice(0, 74)]
  for (let i = 74; i < line.length; i += 73) parts.push(` ${line.slice(i, i + 73)}`)
  return parts.join('\r\n')
}

/** The contact file behind "Save contact". Phones open it straight in Contacts. */
export async function GET() {
  const photo = await readFile(
    path.join(process.cwd(), 'public/card/contact-photo.jpg'),
    'base64',
  )

  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:;${brand.name};;;`,
    `FN:${brand.name}`,
    `ORG:${brand.name}`,
    'X-ABShowAs:COMPANY',
    `TITLE:${brand.tagline}`,
    ...phones.map((p) => `TEL;TYPE=WORK,VOICE:${p.href.replace('tel:', '')}`),
    `EMAIL;TYPE=WORK,INTERNET:${email.display}`,
    `URL:${siteUrl}`,
    'ADR;TYPE=WORK:;3rd Floor\\, Sai Sudha Sadan;Plot No. 15/1\\, Sector 3\\, HUDA Techno Enclave\\, Opp. Mindspace Raheja IT Park\\, Madhapur;Hyderabad;Telangana;500081;India',
    ...socialLinks.map((s) => `X-SOCIALPROFILE;TYPE=${s.id}:${s.href}`),
    `PHOTO;ENCODING=b;TYPE=JPEG:${photo}`,
    'END:VCARD',
  ]

  return new Response(`${lines.map(fold).join('\r\n')}\r\n`, {
    headers: {
      'Content-Type': 'text/vcard; charset=utf-8',
      'Content-Disposition': 'inline; filename="M-Desien.vcf"',
    },
  })
}
