import { useContent } from '../content/ContentProvider';
import { Reveal } from './shared';
export default function Credits() {
  const data = useContent();
  return (
    <section className="container about-page">
      <Reveal>
        <p className="hero-kicker">
          <span className="kicker-rule" />
          关于项目
        </p>
        <h1>
          让声音，
          <br />
          重新连接<em>地方。</em>
        </h1>
        <p className="about-lead">
          乡音之间是一个从方言歌曲出发的文化探索空间。我们把聆听、影像、阅读与音乐研究放在一起，让每首歌拥有可以不断生长的档案。
        </p>
      </Reveal>
      <div className="about-grid">
        <Reveal>
          <h2>从一首歌开始</h2>
          <p>
            当前收录《来去打工》。作品资料与声音研究分开核对：原始视频可供观看，研究录音及逐字标注将在对应版本确认后接入。
          </p>
          <p>网站中的岭南照片为氛围影像，不表示创作者故乡或歌曲采录地点。</p>
          <h2>一张有边界意识的地图</h2>
          <p>
            底图展示广东、广西、海南与港澳的地域轮廓。语言徽记仅标示概略分布，不能代替语言地图集，也不表示区域内只存在一种语言。歌曲在地图上的位置是语言导航点，不是录制坐标。
          </p>
          <a
            href="https://www.gdhmo.gov.cn/gaikuang/content/post_70415.html"
            target="_blank"
            rel="noreferrer"
          >
            语言分布参考 ↗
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
