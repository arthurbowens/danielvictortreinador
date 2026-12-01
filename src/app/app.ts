import { NgTemplateOutlet } from '@angular/common';
import { Component, OnDestroy, signal } from '@angular/core';
import {
  ANAMNESE_INTRO_LINES,
  ANAMNESE_STEPS,
  AnamneseStep,
  buildAnamneseWhatsAppMessage,
} from './anamnese-assistant.data';

export interface ChatMessage {
  id: number;
  from: 'bot' | 'user';
  text: string;
}

export interface Testimonial {
  id: string;
  name: string;
  messages: string[];
}

export interface Plan {
  id: string;
  name: string;
  price: string;
  priceSuffix: string;
  duration?: string;
  tagline: string;
  description: string[];
  sections: PlanSection[];
  closing?: string;
  ctaLabel: string;
  recommended?: boolean;
  whatsappMessage: string;
}

export interface PlanSection {
  title: string;
  items: string[];
}

export interface Method {
  id: string;
  name: string;
  tagline: string;
  description: string;
  items: string[];
  ctaLabel: string;
  whatsappMessage: string;
}

export interface FaqItem {
  question: string;
  answer: string;
}

@Component({
  selector: 'app-root',
  imports: [NgTemplateOutlet],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnDestroy {
  /** Número com DDI + DDD, somente dígitos. */
  readonly whatsappPhone = '5511958727755';

  readonly testimonials: Testimonial[] = [
    {
      id: 'valeria',
      name: 'Valéria de Jesus',
      messages: [
        'Muito ilusão da minha parte achar que seria um sumô comum kkkkkkkkkkkkkk',
        'Obrigada',
        'Boa semana 😘',
        'Mas eu fiz esse segundo vídeo! Vou manter ele',
        'O treino tá top gostei bastante',
        'Parabéns pelo seu dia e o bom profissional que é!',
      ],
    },
    {
      id: 'nabi-treino',
      name: 'Nabi Oliveira dos Santos',
      messages: [
        'Olá Daniel, boa noite',
        'tudo bem com você?',
        'acabei de bater o olho no treino e gostei demais',
        'parabéns pelo trabalho',
        'muito obrigado',
      ],
    },
    {
      id: 'aparecido',
      name: 'Aparecido Marinho Gonçalves',
      messages: [
        'Daniel, vc é fera mesmo hein...',
        'Desde que comecei seus treinos melhorei força, definição, disposição...',
        'E esses treinos me deixam no pump!!!',
        'Muito bom, treinos desafiadores, curtos e eficientes, ainda bem que te encontrei',
        'Um abraço cara',
        'Qdo o profissional é bom a gente tem que elogiar. Parabéns',
      ],
    },
    {
      id: 'nabi-suporte',
      name: 'Nabi Oliveira dos Santos',
      messages: [
        'cara',
        'show',
        'muito obrigado',
        'gostei bastante do treino hoje e de toda sua atenção e suporte',
        'tá de parabéns',
      ],
    },
  ];

  readonly activeTestimonial = signal(0);
  readonly mobileMenuOpen = signal(false);

  readonly anamneseSteps = ANAMNESE_STEPS;
  readonly anamneseTotalSteps = ANAMNESE_STEPS.length;
  readonly anamneseChatOpen = signal(false);
  readonly anamneseMessages = signal<ChatMessage[]>([]);
  readonly anamneseStepIndex = signal(0);
  readonly anamneseAnswers = signal<Record<string, string>>({});
  readonly anamneseComplete = signal(false);
  readonly anamneseInitialized = signal(false);
  readonly chatInput = signal('');
  readonly anamneseChatStyle = signal<Record<string, string>>({});
  readonly anamneseChatMobileFit = signal(false);

  private touchStartX = 0;
  private touchStartY = 0;
  private pointerStartX = 0;
  private pointerStartY = 0;
  private pointerActive = false;
  private readonly swipeThreshold = 48;
  private chatMessageSeq = 0;
  private anamneseSubmitting = false;
  private chatViewportCleanup?: () => void;

  ngOnDestroy(): void {
    this.unbindChatViewport();
  }

  carouselTransform(): string {
    const index = this.activeTestimonial();
    const offset = (100 / this.testimonials.length) * index;
    return `translate3d(-${offset}%, 0, 0)`;
  }

  carouselSlideBasis(): string {
    return `${100 / this.testimonials.length}%`;
  }

  testimonialInitials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  nextTestimonial(): void {
    const total = this.testimonials.length;
    this.activeTestimonial.update((i) => (i + 1) % total);
  }

  prevTestimonial(): void {
    const total = this.testimonials.length;
    this.activeTestimonial.update((i) => (i - 1 + total) % total);
  }

  goToTestimonial(index: number): void {
    this.activeTestimonial.set(index);
  }

  toggleMobileMenu(): void {
    this.mobileMenuOpen.update((open) => !open);
  }

  closeMobileMenu(): void {
    this.mobileMenuOpen.set(false);
  }

  onCarouselTouchStart(event: Event): void {
    if (!(event instanceof TouchEvent) || event.touches.length !== 1) return;
    const touch = event.touches[0];
    this.touchStartX = touch.clientX;
    this.touchStartY = touch.clientY;
  }

  onCarouselTouchEnd(event: Event): void {
    if (!(event instanceof TouchEvent) || event.changedTouches.length === 0) return;
    const touch = event.changedTouches[0];
    this.handleHorizontalSwipe(touch.clientX - this.touchStartX, touch.clientY - this.touchStartY);
  }

  onCarouselPointerDown(event: PointerEvent): void {
    if (event.pointerType === 'touch') return;
    this.pointerActive = true;
    this.pointerStartX = event.clientX;
    this.pointerStartY = event.clientY;
  }

  onCarouselPointerUp(event: PointerEvent): void {
    if (event.pointerType === 'touch' || !this.pointerActive) return;
    this.pointerActive = false;
    this.handleHorizontalSwipe(
      event.clientX - this.pointerStartX,
      event.clientY - this.pointerStartY,
    );
  }

  onCarouselKeydown(event: KeyboardEvent): void {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      this.nextTestimonial();
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      this.prevTestimonial();
    }
  }

  /** Só troca slide em gesto horizontal claro; vertical segue rolando a página. */
  private handleHorizontalSwipe(deltaX: number, deltaY: number): void {
    if (Math.abs(deltaX) < this.swipeThreshold) return;
    if (Math.abs(deltaX) <= Math.abs(deltaY)) return;

    deltaX < 0 ? this.nextTestimonial() : this.prevTestimonial();
  }

  whatsAppLink(message: string): string {
    return `https://wa.me/${this.whatsappPhone}?text=${encodeURIComponent(message)}`;
  }

  currentAnamneseStep(): AnamneseStep | null {
    if (this.anamneseComplete()) return null;
    return this.anamneseSteps[this.anamneseStepIndex()] ?? null;
  }

  anamneseProgressLabel(): string {
    if (this.anamneseComplete()) return 'Anamnese concluída';
    return `Pergunta ${this.anamneseStepIndex() + 1} de ${this.anamneseTotalSteps}`;
  }

  currentAnamnesePrompt(): string {
    const step = this.currentAnamneseStep();
    if (!step) return '';
    return step.prompt(this.anamneseAnswers());
  }

  anamneseWhatsAppUrl(): string {
    return this.whatsAppLink(buildAnamneseWhatsAppMessage(this.anamneseAnswers()));
  }

  openAnamneseChat(): void {
    if (!this.anamneseInitialized()) {
      this.startAnamneseConversation();
      this.anamneseInitialized.set(true);
    } else {
      this.syncCurrentQuestionInChat();
    }
    this.anamneseChatOpen.set(true);
    this.bindChatViewport();
    this.scheduleChatScroll();
  }

  closeAnamneseChat(): void {
    this.anamneseChatOpen.set(false);
    this.unbindChatViewport();
  }

  toggleAnamneseChat(): void {
    if (this.anamneseChatOpen()) {
      this.closeAnamneseChat();
    } else {
      this.openAnamneseChat();
    }
  }

  onChatInput(event: Event): void {
    this.chatInput.set((event.target as HTMLInputElement).value);
  }

  sendChatInput(): void {
    const value = this.chatInput().trim();
    if (!value) return;
    this.submitAnamneseAnswer(value);
    this.chatInput.set('');
  }

  onChatInputKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      this.sendChatInput();
    }
  }

  onChatInputFocus(): void {
    this.syncAnamneseChatToVisualViewport();
    this.scheduleChatScroll();
    if (typeof window === 'undefined') return;
    window.setTimeout(() => this.syncAnamneseChatToVisualViewport(), 280);
    window.setTimeout(() => this.scheduleChatScroll(), 320);
  }

  private bindChatViewport(): void {
    if (typeof window === 'undefined') return;
    this.unbindChatViewport();

    const update = () => this.syncAnamneseChatToVisualViewport();
    update();

    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);

    const vv = window.visualViewport;
    if (vv) {
      vv.addEventListener('resize', update);
      vv.addEventListener('scroll', update);
      this.chatViewportCleanup = () => {
        vv.removeEventListener('resize', update);
        vv.removeEventListener('scroll', update);
        window.removeEventListener('resize', update);
        window.removeEventListener('orientationchange', update);
      };
      return;
    }

    this.chatViewportCleanup = () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }

  private unbindChatViewport(): void {
    this.chatViewportCleanup?.();
    this.chatViewportCleanup = undefined;
    this.anamneseChatStyle.set({});
    this.anamneseChatMobileFit.set(false);
  }

  private syncAnamneseChatToVisualViewport(): void {
    if (typeof window === 'undefined' || !this.anamneseChatOpen()) return;

    const isMobile = window.matchMedia('(max-width: 767px)').matches;
    if (!isMobile) {
      this.anamneseChatStyle.set({});
      this.anamneseChatMobileFit.set(false);
      return;
    }

    const vv = window.visualViewport;
    const gap = 8;
    const width = vv ? vv.width : window.innerWidth;
    const height = vv ? vv.height : window.innerHeight;
    const offsetTop = vv?.offsetTop ?? 0;
    const offsetLeft = vv?.offsetLeft ?? 0;

    this.anamneseChatMobileFit.set(true);
    this.anamneseChatStyle.set({
      top: `${offsetTop + gap}px`,
      left: `${offsetLeft + gap}px`,
      width: `${Math.max(0, width - gap * 2)}px`,
      height: `${Math.max(220, height - gap * 2)}px`,
      bottom: 'auto',
      right: 'auto',
      maxHeight: 'none',
      marginLeft: '0',
      marginRight: '0',
    });
  }

  chooseAnamneseOption(option: string): void {
    this.submitAnamneseAnswer(option);
  }

  private startAnamneseConversation(): void {
    this.chatMessageSeq = 0;
    const messages: ChatMessage[] = ANAMNESE_INTRO_LINES.map((text) => this.createChatMessage('bot', text));
    const first = ANAMNESE_STEPS[0];
    messages.push(this.createChatMessage('bot', first.prompt({})));
    this.anamneseMessages.set(messages);
    this.anamneseStepIndex.set(0);
    this.anamneseAnswers.set({});
    this.anamneseComplete.set(false);
    this.chatInput.set('');
    this.anamneseSubmitting = false;
  }

  private createChatMessage(from: 'bot' | 'user', text: string): ChatMessage {
    return { id: ++this.chatMessageSeq, from, text };
  }

  private syncCurrentQuestionInChat(): void {
    if (this.anamneseComplete()) return;
    const prompt = this.currentAnamnesePrompt();
    if (!prompt) return;

    const messages = this.anamneseMessages();
    const lastBot = [...messages].reverse().find((message) => message.from === 'bot');
    if (lastBot?.text === prompt) return;

    this.anamneseMessages.update((current) => [...current, this.createChatMessage('bot', prompt)]);
  }

  private scheduleChatScroll(): void {
    if (typeof window === 'undefined') return;
    window.setTimeout(() => this.scrollChatToBottom(), 0);
    window.setTimeout(() => this.scrollChatToBottom(), 120);
  }

  private scrollChatToBottom(): void {
    if (typeof document === 'undefined') return;
    const body = document.querySelector('.anamnese-chat__body');
    if (body instanceof HTMLElement) {
      body.scrollTop = body.scrollHeight;
    }
  }

  private openAnamneseWhatsApp(answers: Record<string, string>): void {
    const url = this.whatsAppLink(buildAnamneseWhatsAppMessage(answers));
    if (typeof window === 'undefined') return;
    window.setTimeout(() => {
      window.open(url, '_blank', 'noopener,noreferrer');
    }, 500);
  }

  private submitAnamneseAnswer(raw: string): void {
    const value = raw.trim();
    if (!value || this.anamneseComplete() || this.anamneseSubmitting) return;

    const step = this.currentAnamneseStep();
    if (!step) return;

    this.anamneseSubmitting = true;
    const answers = { ...this.anamneseAnswers(), [step.key]: value };
    this.anamneseAnswers.set(answers);

    const userMessage = this.createChatMessage('user', value);
    const nextIndex = this.anamneseStepIndex() + 1;

    if (nextIndex >= this.anamneseSteps.length) {
      const name = answers['nome'] ?? '';
      this.anamneseComplete.set(true);
      this.anamneseStepIndex.set(nextIndex);
      this.anamneseMessages.update((messages) => [
        ...messages,
        userMessage,
        this.createChatMessage(
          'bot',
          `Perfeito${name ? `, ${name}` : ''}! Abrindo o WhatsApp com suas respostas...`,
        ),
      ]);
      this.scheduleChatScroll();
      this.openAnamneseWhatsApp(answers);
      this.anamneseSubmitting = false;
      return;
    }

    const nextStep = this.anamneseSteps[nextIndex];
    const nextQuestion = this.createChatMessage('bot', nextStep.prompt(answers));
    this.anamneseStepIndex.set(nextIndex);
    this.anamneseMessages.update((messages) => [...messages, userMessage, nextQuestion]);
    this.scheduleChatScroll();
    this.anamneseSubmitting = false;
  }

  readonly msgHero =
    'Olá, Daniel Victor! Vim pelo site e quero começar minha consultoria. Podemos conversar sobre a avaliação inicial?';

  readonly msgPlanos =
    'Olá! Gostaria de conhecer os planos de acompanhamento (Start, Performance e Elite) e saber qual combina com meu objetivo.';

  readonly msgAvaliacao =
    'Olá! Quero iniciar minha avaliação física (anamnese e questionário de aptidão). Como faço?';

  readonly msgFooter =
    'Olá, Daniel Victor! Tenho uma dúvida sobre a consultoria e gostaria de falar com você.';

  readonly methods: Method[] = [
    {
      id: 'corre-forte',
      name: 'Método Corre Forte',
      tagline: 'Sua corrida merece mais do que quilômetros.',
      description:
        'Um planejamento de treinamento desenvolvido para corredores que desejam melhorar seu desempenho, desenvolver força, resistência e condicionamento físico.',
      items: [
        'Desenvolvimento de força para corredores.',
        'Condicionamento físico e resistência.',
        'Evolução do desempenho.',
        'Planejamento e progressão do treinamento.',
      ],
      ctaLabel: 'Conheça o Corre Forte',
      whatsappMessage:
        'Olá, Daniel Victor! Quero conhecer o Método Corre Forte. Pode me explicar como funciona?',
    },
    {
      id: 'construa',
      name: 'Método Construa',
      tagline: 'Construa sua melhor versão através do treinamento.',
      description:
        'Um método voltado para pessoas que buscam hipertrofia, desenvolvimento muscular, aumento de força e evolução física por meio de um planejamento individualizado.',
      items: [
        'Hipertrofia e desenvolvimento muscular.',
        'Desenvolvimento de força e progressão de cargas.',
        'Organização e periodização do treino.',
      ],
      ctaLabel: 'Conheça o Construa',
      whatsappMessage:
        'Olá, Daniel Victor! Quero conhecer o Método Construa. Pode me explicar como funciona?',
    },
    {
      id: 'de-volta-ao-movimento',
      name: 'Método De Volta ao Movimento',
      tagline: 'Retome o movimento. Reconstrua sua confiança. Evolua no seu ritmo.',
      description:
        'Um planejamento individualizado para pessoas que desejam retomar a prática de exercícios, desenvolver condicionamento e melhorar sua capacidade de movimento, respeitando suas necessidades e limitações.',
      items: [
        'Retomada gradual da atividade física.',
        'Desenvolvimento da mobilidade e condicionamento.',
        'Progressão dos exercícios e respeito às necessidades individuais.',
      ],
      ctaLabel: 'Conheça o método',
      whatsappMessage:
        'Olá, Daniel Victor! Quero conhecer o Método De Volta ao Movimento. Pode me explicar como funciona?',
    },
  ];

  readonly plans: Plan[] = [
    {
      id: 'start',
      name: 'Start',
      duration: '3 meses',
      price: '897,00',
      priceSuffix: 'valor total',
      tagline:
        'Ideal para quem deseja iniciar um processo de evolução com planejamento e acompanhamento profissional.',
      description: [],
      sections: [
        {
          title: 'O que está incluído',
          items: [
            'Avaliação inicial e treinamento individualizado.',
            'Acompanhamento semanal e ajustes conforme necessidade.',
            'Acesso à plataforma de saúde e fitness.',
            'Treinamento no MFIT, conforme preferência.',
            'Biblioteca exclusiva de vídeos técnicos.',
            'Uma reavaliação programada.',
          ],
        },
      ],
      ctaLabel: 'Quero começar',
      whatsappMessage:
        'Olá, Daniel Victor! Quero o plano Start (3 meses, R$ 897,00). Como faço para começar?',
    },
    {
      id: 'performance',
      name: 'Performance',
      duration: '6 meses',
      price: '1.797,00',
      priceSuffix: 'valor total',
      tagline: 'Ideal para quem busca continuidade, consistência e evolução planejada.',
      description: [],
      sections: [
        {
          title: 'O que está incluído',
          items: [
            'Todos os benefícios do Start.',
            'Planejamento de médio prazo.',
            'Duas reavaliações programadas.',
            'Análise periódica dos indicadores de evolução.',
            'Ajustes periódicos e relatório simplificado de progresso.',
          ],
        },
      ],
      ctaLabel: 'Quero evoluir',
      recommended: true,
      whatsappMessage:
        'Olá, Daniel Victor! Quero o plano Performance (6 meses, R$ 1.797,00). Como faço para começar?',
    },
    {
      id: 'elite',
      name: 'Elite',
      duration: '12 meses',
      price: '3.397,00',
      priceSuffix: 'valor total',
      tagline:
        'A experiência mais completa da consultoria, para quem deseja acompanhamento de longo prazo e planejamento anual.',
      description: [],
      sections: [
        {
          title: 'O que está incluído',
          items: [
            'Todos os benefícios do Performance.',
            'Planejamento anual de treinamento.',
            'Quatro reavaliações programadas.',
            'Análise ampliada e relatório completo de evolução.',
            'Planejamento de metas de curto, médio e longo prazo.',
            'Prioridade de atendimento, dentro dos horários e prazos definidos.',
          ],
        },
      ],
      ctaLabel: 'Quero meu acompanhamento Elite',
      whatsappMessage:
        'Olá, Daniel Victor! Quero o plano Elite (12 meses, R$ 3.397,00). Como faço para começar?',
    },
  ];

  /** Serviço independente, vendido à parte dos planos de acompanhamento. */
  readonly kettlebellPlan: Plan = {
    id: 'kettlebell-total',
    name: 'Kettlebell Total',
    price: '147,90',
    priceSuffix: '/mês',
    tagline: 'Treinamento inteligente para quem busca praticidade, eficiência e liberdade para treinar.',
    description: [
      'O Kettlebell Total é um programa de treinamento personalizado com foco no uso do kettlebell e do peso corporal, ideal para adultos que desejam otimizar o tempo e treinar em casa ou na área de pesos livres da academia, sem depender de máquinas ou de uma grande variedade de equipamentos.',
      'O planejamento é adaptado ao seu nível de condicionamento, às suas necessidades e aos seus objetivos, com acompanhamento profissional e progressão estruturada.',
    ],
    sections: [
      {
        title: 'Protocolos de treinamento',
        items: [
          'Força muscular: desenvolvimento da força e da capacidade de realizar movimentos com eficiência.',
          'Condicionamento metabólico: sessões planejadas para aumentar a demanda energética e contribuir para o gasto calórico.',
          'Mobilidade: exercícios voltados à melhora da amplitude de movimento e do controle corporal.',
        ],
      },
      {
        title: 'O que você recebe',
        items: [
          'Planejamento de treinamento individualizado.',
          'Exercícios com kettlebell e peso corporal.',
          'Prescrição de séries, repetições, intervalos e orientações de execução.',
          'Biblioteca de vídeos com demonstrações das técnicas de execução com kettlebell.',
          'Adaptações para iniciantes e praticantes intermediários.',
          'Progressão planejada de acordo com sua evolução.',
          'Acompanhamento profissional e ajustes no planejamento.',
          'Atualização do treino a cada 30 dias.',
          'Acesso à plataforma enquanto a assinatura estiver ativa.',
          'Reunião ao vivo para esclarecer dúvidas e alinhar as estratégias do treinamento.',
        ],
      },
    ],
    closing: 'Praticidade para treinar. Estratégia para evoluir.',
    ctaLabel: 'Contratar Kettlebell Total',
    whatsappMessage:
      'Olá, Daniel Victor! Tenho interesse no Kettlebell Total (R$ 147,90/mês). Quero saber como começar.',
  };

  readonly faq: FaqItem[] = [
    {
      question: 'A consultoria é totalmente on-line?',
      answer:
        'Sim. O acompanhamento é realizado por meio das plataformas digitais utilizadas pela consultoria, com treinamento individualizado e acompanhamento semanal.',
    },
    {
      question: 'Preciso utilizar o MFIT?',
      answer:
        'O treinamento também poderá ser disponibilizado no MFIT para quem preferir acompanhar os exercícios pelo aplicativo.',
    },
    {
      question: 'Como funciona o acompanhamento semanal?',
      answer:
        'O aluno realiza atualizações periódicas sobre seu treinamento. O treinador analisa as informações e orienta os ajustes necessários.',
    },
    {
      question: 'Como acesso os vídeos dos exercícios?',
      answer:
        'O aluno recebe acesso à biblioteca exclusiva de vídeos técnicos, organizada para facilitar a consulta e a execução dos movimentos.',
    },
    {
      question: 'A consultoria inclui acompanhamento nutricional?',
      answer:
        'A consultoria disponibiliza conteúdos educativos gerais sobre saúde e hábitos saudáveis. A prescrição de dietas e o acompanhamento nutricional individualizado não fazem parte do serviço de treinamento.',
    },
    {
      question: 'Posso renovar meu plano?',
      answer:
        'Sim. Ao término do período contratado, o aluno poderá conversar com o treinador sobre a continuidade do acompanhamento.',
    },
  ];
}
