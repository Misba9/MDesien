import { socialLinks, type SocialId } from '@/lib/site'
import { cn } from '@/lib/utils'

/** Brand marks, drawn at 24 x 24 in the current text colour. */
const icons: Record<SocialId, string> = {
  instagram:
    'M12 2.98c2.94 0 3.29.01 4.45.06 1.07.05 1.65.23 2.04.38.51.2.88.44 1.26.82.39.38.62.75.82 1.26.15.39.33.97.38 2.04.05 1.16.07 1.51.07 4.46s-.02 3.3-.07 4.46c-.05 1.07-.23 1.65-.38 2.04-.2.51-.43.88-.82 1.26-.38.38-.75.62-1.26.82-.39.15-.97.33-2.04.38-1.16.05-1.51.06-4.45.06s-3.29-.01-4.45-.06c-1.07-.05-1.65-.23-2.04-.38a3.4 3.4 0 0 1-1.26-.82 3.4 3.4 0 0 1-.82-1.26c-.15-.39-.33-.97-.38-2.04C2.96 15.3 2.94 14.95 2.94 12s.02-3.3.07-4.46c.05-1.07.23-1.65.38-2.04.2-.51.43-.88.82-1.26.38-.38.75-.62 1.26-.82.39-.15.97-.33 2.04-.38C8.71 2.99 9.06 2.98 12 2.98ZM12 1c-2.99 0-3.36.01-4.54.07-1.17.05-1.97.24-2.67.51-.72.28-1.34.66-1.95 1.27A5.4 5.4 0 0 0 1.58 4.8c-.28.7-.46 1.5-.52 2.67C1.01 8.64 1 9.01 1 12s.01 3.36.06 4.53c.06 1.17.24 1.97.52 2.67.28.73.65 1.34 1.26 1.95.61.61 1.23.99 1.95 1.27.7.27 1.5.46 2.67.51 1.18.06 1.55.07 4.54.07s3.36-.01 4.54-.07c1.17-.05 1.97-.24 2.67-.51a5.4 5.4 0 0 0 1.95-1.27c.61-.61.98-1.22 1.26-1.95.28-.7.46-1.5.52-2.67.05-1.17.06-1.54.06-4.53s-.01-3.36-.06-4.53c-.06-1.17-.24-1.97-.52-2.67a5.4 5.4 0 0 0-1.26-1.95 5.4 5.4 0 0 0-1.95-1.27c-.7-.27-1.5-.46-2.67-.51C15.36 1.01 14.99 1 12 1Zm0 5.35a5.65 5.65 0 1 0 0 11.3 5.65 5.65 0 0 0 0-11.3Zm0 9.32a3.67 3.67 0 1 1 0-7.34 3.67 3.67 0 0 1 0 7.34Zm7.19-9.54a1.32 1.32 0 1 1-2.64 0 1.32 1.32 0 0 1 2.64 0Z',
  facebook:
    'M24 12a12 12 0 1 0-13.88 11.85v-8.38H7.08V12h3.04V9.36c0-3 1.8-4.67 4.54-4.67 1.31 0 2.68.24 2.68.24v2.95h-1.51c-1.49 0-1.95.93-1.95 1.87V12h3.32l-.53 3.47h-2.79v8.38A12 12 0 0 0 24 12Z',
  linkedin:
    'M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13Zm1.78 13.02H3.56V9h3.56v11.45ZM22.23 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0h.01Z',
}

/** Icons only by default; `labelled` adds the network and account name beside each one. */
export function SocialLinks({ labelled = false, className }: { labelled?: boolean; className?: string }) {
  return (
    <ul className={cn(labelled ? 'flex flex-col' : 'flex items-center gap-2', className)}>
      {socialLinks.map(({ id, label, handle, href }) => (
        <li key={id}>
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${label} (opens in a new tab)`}
            className={cn(
              'group/social inline-flex items-center text-espresso outline-none transition-colors duration-300 hover:text-bronze focus-visible:ring-1 focus-visible:ring-bronze focus-visible:ring-offset-2 focus-visible:ring-offset-ivory',
              labelled ? 'min-h-11 gap-3 text-sm' : 'size-11 justify-center border border-border hover:border-bronze',
            )}
          >
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={cn('shrink-0', labelled ? 'size-[18px]' : 'size-4')}>
              <path d={icons[id]} />
            </svg>
            {labelled && (
              <span>
                {label} <span className="ml-1 text-muted-foreground transition-colors duration-300 group-hover/social:text-bronze">{handle}</span>
              </span>
            )}
          </a>
        </li>
      ))}
    </ul>
  )
}
