import { useContent } from '../content/ContentProvider';
import { Reveal } from './shared';
export default function Credits() {
  const data = useContent();
  return (
    <section className="container about-page">
      <Reveal>
        <h1>
          关于<em>乡音之间</em>
        </h1>
        <p className="about-lead">
          我们收录岭南的方言歌，也收下歌里唱到的日子。第一首是汕头音乐人王以诺的《来去打工》。他一开口，唱的就是一顿没钱吃的早饭。
        </p>
      </Reveal>
      <div className="about-grid">
        <Reveal>
          <h2>听他怎样唱“无钱”</h2>
          <p>
            王以诺用“无钱”连起两句歌词。在歌词页，点一个字能看它的潮拼和意思。在音乐研究页，同一个字还可以单独回听，听他怎样起音、怎样收尾。
          </p>
          <h2>地图上的乡音</h2>
          <p>
            岭南的许多地方通行好几种话。地图把各乡音标在大致通行的地方。点开潮汕一带的歌名，就能听见王以诺的弹唱。
          </p>
          <a
            href="https://www.gdhmo.gov.cn/gaikuang/content/post_70415.html"
            target="_blank"
            rel="noreferrer"
          >
            广东各地的方言 ↗
          </a>
        </Reveal>
        <Reveal>
          <h2>影像与地图署名</h2>
          {data.credits.map((c) => (
            <div className="credit" key={c.title}>
              <a href={c.url} target="_blank" rel="noreferrer">
                {c.title} ↗
              </a>
              <a className="license" href={c.licenseUrl} target="_blank" rel="noreferrer">
                {c.license}
              </a>
              <p>{c.note}</p>
            </div>
          ))}
        </Reveal>
      </div>
    </section>
  );
}
