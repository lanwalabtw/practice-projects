<?php
/* Template Name: О нас */
get_header();
?>
<section class="page-hero">
  <div class="container">
    <span class="eyebrow">О фотостудии</span>
    <h1>О нас</h1>
  </div>
</section>

<section class="section">
  <div class="container about-grid">
    <div class="about-photo">
      <img src="<?php echo studiokiss_img('about-studio.svg'); ?>" alt="Команда фотостудии StudioKiss" />
    </div>
    <div class="about-text">
      <h2>Искусство живого света и искренних кадров</h2>
      <p>Фотостудия <strong>«StudioKiss»</strong> — это творческое пространство площадью 235 м² в историческом центре Москвы, созданное для портретных, свадебных, семейных и коммерческих съёмок.</p>
      <p>За 6 лет работы мы провели более 4 800 фотосессий для частных клиентов, модных брендов и глянцевых журналов. Наша цель — сделать так, чтобы каждый гость чувствовал себя свободно и получил кадры, которыми захочется гордиться.</p>
      <div class="stats-mini">
        <div><strong>235 м²</strong><span>3 интерьерных зала</span></div>
        <div><strong>4 800+</strong><span>проведённых съёмок</span></div>
        <div><strong>6 лет</strong><span>опыта на рынке</span></div>
      </div>
      <a href="<?php echo esc_url(home_url('/zakazat-meropriyatie/')); ?>" class="btn btn-primary">Забронировать съёмку</a>
    </div>
  </div>
</section>
<?php get_footer(); ?>
