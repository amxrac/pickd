import { Link } from 'react-router'
import { config } from '../config'
import { Icon } from './Icon'
import s from './Footer.module.css'

export function Footer() {
  return (
    <footer className={s.footer}>
      <div className={s.inner}>
        <p>
          <b>Devnet only.</b> Pots use test USDC with no real value. Results are settled on-chain. Not financial
          advice.
        </p>
        <div className={s.links}>
          <Link className={s.link} to="/how">
            <Icon name="book" />
            How it works &amp; FAQ
          </Link>
          <a className={s.link} href={`${config.repoUrl}/issues/new`} target="_blank" rel="noopener noreferrer">
            <Icon name="msg" />
            Feedback / Report an issue
          </a>
          <a
            className={s.source}
            href={config.repoUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="View source on GitHub"
          >
            <img className={`${s.github} ${s.githubBlack}`} src="/GitHub_Invertocat_Black.svg" alt="" width={20} height={20} />
            <img className={`${s.github} ${s.githubWhite}`} src="/GitHub_Invertocat_White.svg" alt="" width={20} height={20} />
            <span className={s.sourceText} aria-hidden="true">
              View source
            </span>
          </a>
        </div>
      </div>
    </footer>
  )
}
