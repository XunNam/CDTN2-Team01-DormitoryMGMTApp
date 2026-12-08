import type { ReactNode } from "react";
import Link from "next/link";
import styles from "./landing-page.module.css";

function Arrow({ diagonal = false }: { diagonal?: boolean }) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d={diagonal ? "M6 18 18 6M6 6h12v12" : "M5 12h14m-5-5 5 5-5 5"} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function FeatureIcon({ kind }: { kind: "room" | "request" | "receipt" }) {
  const paths: Record<typeof kind, ReactNode> = {
    room: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 7h1m4 0h1M9 11h1m4 0h1M10 21v-5h4v5" /></>,
    request: <><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4V2m6 2V2M9 10h6m-6 5 2 2 4-4" /></>,
    receipt: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" /><path d="M9 8h6m-6 4h6m-6 4h3" /></>,
  };
  return <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[kind]}</svg>;
}

function CampusVisual() {
  return <div className={styles.visual} aria-hidden="true">
    <div className={styles.orbit} /><div className={styles.orbitInner} />
    <span className={styles.visualTop}>KẾT NỐI ĐỜI SỐNG SINH VIÊN</span>
    <div className={styles.buildings}>
      <div className={styles.smallTower}>{Array.from({ length: 6 }, (_, i) => <span key={i} />)}</div>
      <div className={styles.mainTower}>{Array.from({ length: 15 }, (_, i) => <span key={i} className={i === 13 ? styles.door : undefined} />)}</div>
      <div className={styles.accentTower}><span /><span /><span /></div>
    </div>
    <div className={styles.ground} />
    <div className={styles.visualNote}><span className={styles.noteIcon}><FeatureIcon kind="room" /></span><div><strong>Một nơi để bắt đầu.</strong><span>Một hành trình để kết nối.</span></div></div>
    <span className={styles.visualIndex}>DORMFLOW / CAMPUS LIVING</span>
  </div>;
}

const features = [
  { kind: "room" as const, index: "01", title: "Tìm hiểu phòng ở", text: "Tra cứu phòng, sức chứa và thông tin lưu trú để chọn không gian phù hợp." },
  { kind: "request" as const, index: "02", title: "Đăng ký lưu trú", text: "Gửi nguyện vọng và theo dõi kết quả xét duyệt ngay trên tài khoản của bạn." },
  { kind: "receipt" as const, index: "03", title: "Theo dõi thu phí", text: "Xem phiếu thu và trạng thái thanh toán gắn với hồ sơ lưu trú của mình." },
];

// Names and course information verified against the repository README on GitHub.
const members = ["Bùi Thế Anh", "Nguyễn Đỗ Tuấn Kiệt", "Trần Quốc Vương", "Trần Tuấn Kiệt"];

export default function LandingPage() {
  return <div className={styles.page}>
    <a className={styles.skipLink} href="#noi-dung">Đến nội dung chính</a>
    <header className={styles.header}>
      <Link className={styles.brand} href="/" aria-label="VLU DormFlow, trang chủ"><span>VLU</span><span className={styles.brandDivider} /><span>DormFlow</span></Link>
      <nav className={styles.nav} aria-label="Điều hướng chính"><a className={styles.navLink} href="#tinh-nang">Tính năng</a><a className={styles.navLink} href="#gioi-thieu">Giới thiệu</a><a className={styles.navLogin} href="/login">Đăng nhập <Arrow /></a></nav>
    </header>

    <main id="noi-dung">
      <section className={styles.hero} aria-labelledby="hero-title">
        <div className={styles.heroBody}>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}><span />KHÔNG GIAN SỐ CHO ĐỜI SỐNG KÝ TÚC XÁ</p>
            <h1 id="hero-title">Chỗ ở an tâm.<br /><span>Hành trình<br />rộng mở.</span></h1>
            <p className={styles.heroDescription}>Từ đăng ký phòng đến theo dõi lưu trú và thu phí, DormFlow kết nối những thông tin bạn cần tại một nơi.</p>
            <div className={styles.heroActions}><a className={styles.primaryButton} href="/login">Đăng nhập DormFlow <Arrow /></a><a className={styles.secondaryButton} href="#tinh-nang">Khám phá tính năng <span aria-hidden="true">↓</span></a></div>
            <p className={styles.heroHint}>Dành cho sinh viên, ban quản lý và quản trị viên.</p>
          </div>
          <CampusVisual />
        </div>
        <div className={styles.heroStrip}><span>Đăng ký lưu trú</span><span>Quản lý phòng ở</span><span>Theo dõi thu phí</span><span className={styles.stripSignature}>Gọn trong một trải nghiệm <Arrow diagonal /></span></div>
      </section>

      <section className={styles.features} id="tinh-nang" aria-labelledby="features-title">
        <div className={styles.sectionHead}><div><p className={styles.sectionEyebrow}>THÔNG TIN RÕ RÀNG. THAO TÁC THUẬN TIỆN.</p><h2 id="features-title">Việc lưu trú,<br />dễ theo dõi hơn.</h2></div><p>Tập trung vào những điều thiết thực trong cuộc sống ký túc xá, từ lúc tìm phòng đến khi hoàn tất hồ sơ lưu trú.</p></div>
        <div className={styles.featureGrid}>{features.map(feature => <article className={styles.feature} key={feature.kind}><div className={styles.featureTop}><span className={styles.featureIcon}><FeatureIcon kind={feature.kind} /></span><span>{feature.index}</span></div><h3>{feature.title}</h3><p>{feature.text}</p></article>)}</div>
      </section>

      <section className={styles.roles} id="gioi-thieu" aria-labelledby="roles-title">
        <div className={styles.roleIntro}><p className={styles.sectionEyebrow}>CÙNG MỘT HỆ THỐNG</p><h2 id="roles-title">Đúng vai trò.<br />Đủ thông tin.</h2><p>Mỗi tài khoản có không gian làm việc phù hợp với nhiệm vụ của mình.</p></div>
        <div className={styles.roleList}><article><span>01 / SINH VIÊN</span><h3>Chủ động theo dõi chỗ ở</h3><p>Tra cứu phòng, gửi đăng ký, xem hồ sơ lưu trú và phiếu thu cá nhân.</p></article><article><span>02 / BAN QUẢN LÝ</span><h3>Liền mạch trong quản lý</h3><p>Quản lý phòng, xét duyệt đăng ký, theo dõi nhận phòng, trả phòng và thu phí.</p></article><article><span>03 / QUẢN TRỊ VIÊN</span><h3>Quản lý tài khoản tập trung</h3><p>Cấp tài khoản, tra cứu và quản lý trạng thái khóa theo quyền được phân công.</p></article></div>
      </section>

      <section className={styles.cta} aria-labelledby="cta-title"><div><p className={styles.sectionEyebrow}>BẮT ĐẦU VỚI DORMFLOW</p><h2 id="cta-title">Không gian của bạn.<br />Thông tin trong tầm tay.</h2></div><div><a className={`${styles.primaryButton} ${styles.ctaButton}`} href="/login">Đăng nhập <Arrow /></a><p>Sử dụng tài khoản đã được cấp.</p></div></section>
    </main>

    <footer className={styles.footer}>
      <div className={styles.footerTop}><div className={styles.footerAbout}><Link className={`${styles.brand} ${styles.footerBrand}`} href="/" aria-label="DormFlow, về đầu trang"><span>VLU</span><span className={styles.brandDivider} /><span>DormFlow</span></Link><p>Hệ thống web quản lý đăng ký lưu trú,<br />phòng ở và thu phí ký túc xá.</p><a className={styles.sourceLink} href="https://github.com/XunNam/CDTN2-Team01-DormitoryMGMTApp" target="_blank" rel="noreferrer">Dự án trên GitHub <Arrow diagonal /></a></div><div className={styles.course}><h3>Chuyên đề tốt nghiệp 2</h3><p>Mã học phần: 261_71ITGR40303_01</p><p>GVHD: Thạc sĩ Hà Đồng Hưng</p></div><div className={styles.team}><h3>Nhóm thực hiện</h3><ul>{members.map(name => <li key={name}>{name}</li>)}</ul></div></div>
      <div className={styles.footerBottom}><span>DormFlow · Chuyên đề tốt nghiệp 2</span><span>Đăng ký lưu trú. Kết nối trải nghiệm.</span></div>
    </footer>
  </div>;
}
