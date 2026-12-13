window.DEV_TRANSLATIONS = {
  pt: {
    meta: {
      title: 'Charlie Fonseca — Pesquisador e Desenvolvedor em IA & Ciência de Dados'
    },
    nav: {
      skip: 'Pular para o conteúdo',
      about: 'Sobre',
      skills: 'Competências',
      experience: 'Experiência',
      projects: 'Projetos',
      publications: 'Publicações',
      education: 'Formação',
      contact: 'Contato',
      hub: '← Hub',
      law: 'Advocacia'
    },
    hero: {
      eyebrow: 'CIÊNCIA DE DADOS · LLMS LOCAIS · VISÃO COMPUTACIONAL',
      subtitle: 'Pesquisador e Desenvolvedor em IA · Ciência de Dados · LLMs Locais & Visão Computacional',
      m1: 'M.Sc. em andamento · PROCC/UFS',
      m2: '3 Registros INPI',
      m3: '2 Artigos WTICIFES 2026',
      ctaProjects: 'Explorar Projetos',
      ctaLattes: 'Currículo Lattes',
      ctaContact: 'Contato'
    },
    about: {
      kicker: '01 // PERFIL',
      title: 'Sobre Mim',
      p1: 'Sou pesquisador e desenvolvedor em Inteligência Artificial e Ciência de Dados, mestrando em Ciência da Computação pelo PROCC/UFS e bacharel em Ciência da Computação pela Universidade Federal de Sergipe (UFS).',
      p2: 'Atuo na construção de sistemas de IA de ponta a ponta — de modelos de Visão Computacional e processamento inteligente de documentos (IDP) à orquestração de modelos de linguagem locais (SLMs/LLMs) e pipelines RAG.',
      p3: 'Minha formação prévia em Direito traz rigor analítico e atenção especial à soberania de dados, privacidade, auditabilidade e conformidade com a LGPD em arquiteturas on-premise.'
    },
    skills: {
      kicker: '02 // STACK TÉCNICA',
      title: 'Competências & Arquitetura',
      groups: [
        {
          title: 'IA Generativa & LLMs Locais',
          description: 'Pipelines RAG, sistemas multiagentes, fine-tuning e inferência local com foco em soberania de dados.',
          tags: ['PyTorch', 'LangChain', 'Ollama', 'Qwen 3.5', 'RAG', 'FAISS', 'BM25', 'Whisper', 'Pyannote']
        },
        {
          title: 'Visão Computacional & Deep Learning',
          description: 'Classificação, detecção de objetos, análise espectral/estrutural de imagens e validação experimental.',
          tags: ['YOLOv8', 'CNNs', 'OpenCV', 'Scikit-learn', 'Pandas', 'PyMuPDF']
        },
        {
          title: 'Engenharia de Software & Dados',
          description: 'APIs assíncronas containerizadas, filas distribuídas, persistência relacional e deploy em nuvem ou on-premise.',
          tags: ['Python', 'FastAPI', 'PostgreSQL', 'Redis', 'Celery', 'Docker', 'AWS', 'Linux', 'Git']
        },
        {
          title: 'Front-End & Interfaces Web',
          description: 'Aplicações web enxutas, responsivas e orientadas a acessibilidade e desempenho.',
          tags: ['HTML5', 'CSS3', 'JavaScript', 'React', 'APIs REST']
        }
      ]
    },
    experience: {
      kicker: '03 // TRAJETÓRIA',
      title: 'Experiência Profissional & Pesquisa',
      earlierSummary: 'Experiências anteriores em tecnologia e anotação de dados (2019–2023)',
      items: [
        {
          role: 'Cientista de Dados P&D',
          org: 'di2win',
          period: 'Out 2025 – Atual',
          description: 'Atuação em P&D em Ciência de Dados: modelagem de gêmeos digitais industriais e sistemas de Processamento Inteligente de Documentos (IDP), abrangendo avaliação RAG, validação clínica e detecção de fraudes documentais com deep learning, SLMs fine-tunados e arquiteturas híbridas. Coautor do software Di2Win Inspect (INPI).'
        },
        {
          role: 'Pesquisador Voluntário em Inteligência Artificial',
          org: 'COPIS / STI — Universidade Federal de Sergipe (UFS)',
          period: 'Jul 2025 – Jun 2026',
          description: 'Idealizador e líder técnico do AtaRI (Redação Inteligente de Atas): API containerizada on-premise com arquitetura Pipes and Filters (FastAPI, Docker, Whisper, Pyannote e Ollama/Qwen 3.5), desenvolvida para automatizar atas de cerca de 500 reuniões mensais na UFS.'
        },
        {
          role: 'Desenvolvedor de Software & Estagiário em IA',
          org: 'ChipLabs / Chip&Cia',
          period: 'Jun 2024 – Set 2025',
          description: 'Desenvolvimento em Python de fluxos automatizados com LLMs e pipelines RAG. Coautor do AssessorAI (registrado no INPI), voltado à análise documental e elaboração automatizada de pareceres jurídicos.'
        },
        {
          role: 'Pesquisador Voluntário em Visão Computacional',
          org: 'DCOMP/UFS & FOA/UNESP',
          period: 'Abr 2024 – Abr 2025',
          description: 'Treinamento e avaliação de modelos YOLOv8 para detecção de anomalias em radiografias odontológicas, originando o projeto HelpU (2º lugar no III SimpOdonto/UNESP e finalista na 13ª edição do Campus Mobile).'
        }
      ],
      earlier: [
        {
          role: 'Personalized Internet Ads Assessor',
          org: 'TELUS International · Jul 2022 – Ago 2023',
          description: 'Avaliação e auditoria de relevância e qualidade de sistemas de recomendação em inglês e português.'
        },
        {
          role: 'Data Annotator',
          org: 'Remotasks · Jan 2022 – Abr 2022',
          description: 'Anotação e rotulagem de dados em francês para treinamento de modelos de IA em equipe internacional.'
        },
        {
          role: 'Desenvolvedor Front-End',
          org: 'SofTeam (Empresa Júnior UFS) · Mar 2019 – Set 2020',
          description: 'Desenvolvimento de interfaces web responsivas com AngularJS e ReactJS sob metodologias ágeis.'
        }
      ]
    },
    projects: {
      kicker: '04 // PORTFÓLIO & PROPRIEDADE INTELECTUAL',
      title: 'Projetos & Registros INPI',
      filters: [
        { id: 'all', label: 'Todos' },
        { id: 'ai', label: 'IA & LLMs' },
        { id: 'vision', label: 'Visão Computacional' },
        { id: 'inpi', label: 'Registros INPI' },
        { id: 'research', label: 'Pesquisa' }
      ],
      items: [
        {
          title: 'Di2Win Inspect',
          badge: 'INPI BR512026008404-0 · 2026',
          categories: ['vision', 'inpi', 'ai'],
          description: 'Software de detecção de fraude documental desenvolvido no contexto de P&D na di2win, combinando aprendizado profundo e análise multimodal.',
          actions: [
            { type: 'link', label: 'Revista INPI (PDF)', url: 'https://revistas.inpi.gov.br/pdf/Programa_de_computador2909.pdf' }
          ]
        },
        {
          title: 'AtaRI — Redação Inteligente de Atas',
          badge: 'TCC Nota 10 · UFS 2026',
          categories: ['ai', 'research'],
          description: 'Pipeline 100% on-premise (Whisper + Pyannote + Ollama/Qwen 3.5) em arquitetura Pipes & Filters com FastAPI, PostgreSQL, Redis/Celery e Docker.',
          actions: [
            { type: 'link', label: 'Artigo WTICIFES 2026', url: 'https://repositorio.wticifes.com.br/handle/123456789/1008' }
          ]
        },
        {
          title: 'Mestrado PROCC/UFS — Computação Forense & MAS',
          badge: 'Pesquisa · 2026–2028',
          categories: ['ai', 'research'],
          description: 'Investigação de sistemas multiagentes cooperativos baseados em SLMs locais e RAG para automação jurídica e análise forense.',
          actions: []
        },
        {
          title: 'AssessorAI',
          badge: 'INPI BR512025000830-9 · 2025',
          categories: ['ai', 'inpi'],
          description: 'Sistema em Python com LangChain, embeddings e LLMs para análise documental e geração automatizada de pareceres jurídicos.',
          actions: [
            { type: 'link', label: 'Revista INPI (PDF)', url: 'https://revistas.inpi.gov.br/pdf/Programa_de_computador2827.pdf' }
          ]
        },
        {
          title: 'HelpU',
          badge: 'Finalista 13º Campus Mobile · 2025',
          categories: ['vision', 'research'],
          description: 'Aplicativo com modelos CNN/YOLOv8 para suporte à interpretação de radiografias odontológicas (cooperação DCOMP/UFS e FOA/UNESP).',
          actions: [
            { type: 'link', label: 'Instituto Claro', url: 'https://www.institutoclaro.org.br/nossas-novidades/conheca-os-projetos-selecionados-para-a-13a-edicao-do-campus-mobile/' }
          ]
        },
        {
          title: 'ReciclaHub',
          badge: 'INPI BR512025002192-5 · 2025',
          categories: ['inpi'],
          description: 'Plataforma mobile/API para conectar recicladoras, empresas e cidadãos com roteirização inteligente de coleta seletiva.',
          actions: [
            { type: 'link', label: 'Revista INPI (PDF)', url: 'https://revistas.inpi.gov.br/pdf/Programa_de_computador2838.pdf' }
          ]
        },
        {
          title: 'Reconhecimento Facial com CNNs',
          badge: 'Visão Computacional · Open Source',
          categories: ['vision'],
          description: 'Classificador em redes neurais convolucionais avaliado nos datasets LFW e Olivetti com foco em pré-processamento de tensores.',
          actions: [
            { type: 'link', label: 'GitHub', url: 'https://github.com/charlierf/hands-on-ml-face-recognition' }
          ]
        }
      ]
    },
    publications: {
      kicker: '05 // PRODUÇÃO CIENTÍFICA',
      title: 'Publicações & Reconhecimentos',
      items: [
        {
          meta: 'WTICIFES 2026 · Artigo Completo',
          title: 'Soberania de dados e IA on-premise: implementação de um pipeline de geração de Atas com modelos de código aberto na UFS',
          description: 'Apresenta a arquitetura local e os resultados experimentais do AtaRI com modelos de código aberto na infraestrutura da universidade.',
          url: 'https://repositorio.wticifes.com.br/handle/123456789/1008',
          linkLabel: 'Acessar Repositório'
        },
        {
          meta: 'WTICIFES 2026 · Artigo Completo',
          title: 'Otimizando a gestão de editais de fomento: um sistema de monitoramento e extração automatizada com IA Generativa',
          description: 'Coautoria em sistema automatizado para coleta e extração estruturada de informações de editais utilizando LLMs.',
          url: 'https://repositorio.wticifes.com.br/handle/123456789/1005',
          linkLabel: 'Acessar Repositório'
        },
        {
          meta: 'III SimpOdonto FOA/UNESP 2024 · 2º Lugar (Graduação)',
          title: 'Sistema de IA baseado em CNNs profundas para reconhecimento em ortopantomografias',
          description: 'Resumo publicado nos anais da Archives of Health Investigation sobre detecção da relação entre dentes posteriores inferiores e canal mandibular.',
          url: 'https://www.archhealthinvestigation.com.br/ARCHI/article/view/6548/7636',
          linkLabel: 'Ver Publicação'
        },
        {
          meta: 'Programa Campus Mobile · 13ª Edição (2025)',
          title: 'Finalista Nacional — Categoria Saúde (Projeto HelpU)',
          description: 'Reconhecimento do Instituto Claro / LSI-TEC pela solução de IA aplicada ao diagnóstico odontológico por imagem.',
          url: 'https://www.institutoclaro.org.br/nossas-novidades/conheca-os-projetos-selecionados-para-a-13a-edicao-do-campus-mobile/',
          linkLabel: 'Ver Seleção'
        }
      ]
    },
    education: {
      kicker: '06 // BASE ACADÊMICA',
      title: 'Formação, Certificações & Idiomas',
      academicHeading: 'Formação Acadêmica',
      certsHeading: 'Certificações Selecionadas',
      langsHeading: 'Idiomas',
      academic: [
        { period: '2026 – 2028 (em andamento)', degree: 'Mestrado em Ciência da Computação', institution: 'PROCC — Universidade Federal de Sergipe (UFS)' },
        { period: '2019 – 2026 (Colação: Ago/2026)', degree: 'Bacharelado em Ciência da Computação', institution: 'Universidade Federal de Sergipe (UFS) · TCC Nota 10', url: 'https://www.sigaa.ufs.br/sigaa/public/diploma_digital/consulta_publica.jsf', linkLabel: 'Diploma Digital MEC (cód. 3.3.0da69b43cfc4)' },
        { period: '2017', degree: 'MBA em Direito Imobiliário', institution: 'Universidade Cândido Mendes (UCAM)' },
        { period: '2010 – 2015', degree: 'Bacharelado em Direito', institution: 'Universidade Tiradentes (UNIT)' }
      ],
      certs: [
        { title: 'AI Agents Fundamentals — Hugging Face', url: 'https://huggingface.co/datasets/agents-course/certificates/resolve/main/certificates/charlierf/2025-04-09.png', linkLabel: 'Certificado' },
        { title: 'Bootcamp Python Data Analytics (68h) — Digital Innovation One', url: 'https://www.dio.me/certificate/JFVZ9R71/share', linkLabel: 'Certificado' },
        { title: 'Imersão Inteligência Artificial 2ª Edição — Alura', url: 'https://cursos.alura.com.br/immersion/certificate/90168542-f154-439f-9cff-95f66a5bde88?lang', linkLabel: 'Certificado' },
        { title: 'Mini-curso de Machine Learning com Scikit-Learn — UFS', url: null, linkLabel: '' }
      ],
      langs: [
        { name: 'Português', level: 'Nativo' },
        { name: 'Inglês', level: 'Fluente' },
        { name: 'Espanhol', level: 'Avançado' },
        { name: 'Francês', level: 'Profissional' },
        { name: 'Alemão', level: 'Básico' },
        { name: 'Mandarim', level: 'Iniciante' }
      ]
    },
    contact: {
      kicker: '07 // CONTATO',
      title: 'Vamos Conversar',
      lead: 'Aberto a colaborações em pesquisa aplicada, desenvolvimento de sistemas com IA local/RAG e projetos de Ciência de Dados.',
      form: {
        name: 'Nome',
        namePh: 'Seu nome',
        email: 'E-mail',
        emailPh: 'seu@email.com',
        subject: 'Assunto',
        subjectPh: 'Ex.: Pesquisa, projeto de IA ou consultoria técnica',
        message: 'Mensagem',
        messagePh: 'Descreva sua demanda ou ideia...',
        submit: 'Enviar Mensagem',
        sending: 'Enviando...',
        success: 'Mensagem enviada com sucesso! Responderei em breve.',
        error: 'Não foi possível enviar no momento. Você também pode escrever para dev@charliefonseca.com.br.'
      }
    },
    footer: {
      copy: '© {year} Charlie Fonseca · Ciência da Computação & IA · Aracaju/SE'
    }
  },
  en: {
    meta: {
      title: 'Charlie Fonseca — AI Researcher & Developer · Data Science'
    },
    nav: {
      skip: 'Skip to content',
      about: 'About',
      skills: 'Skills',
      experience: 'Experience',
      projects: 'Projects',
      publications: 'Publications',
      education: 'Education',
      contact: 'Contact',
      hub: '← Hub',
      law: 'Law Practice'
    },
    hero: {
      eyebrow: 'DATA SCIENCE · LOCAL LLMS · COMPUTER VISION',
      subtitle: 'AI Researcher & Developer · Data Science · Local LLMs & Computer Vision',
      m1: 'M.Sc. Candidate · PROCC/UFS',
      m2: '3 INPI Software Registrations',
      m3: '2 Papers at WTICIFES 2026',
      ctaProjects: 'Explore Projects',
      ctaLattes: 'Lattes CV',
      ctaContact: 'Get in Touch'
    },
    about: {
      kicker: '01 // PROFILE',
      title: 'About Me',
      p1: 'I am an AI Researcher and Developer and M.Sc. candidate in Computer Science at PROCC/UFS, holding a B.Sc. in Computer Science from the Federal University of Sergipe (UFS).',
      p2: 'My work spans end-to-end AI engineering — from Computer Vision and Intelligent Document Processing (IDP) to local language model orchestration (SLMs/LLMs) and RAG pipelines.',
      p3: 'My earlier background in Law reinforces analytical rigor and a strong focus on data sovereignty, privacy, auditability, and regulatory compliance in on-premise architectures.'
    },
    skills: {
      kicker: '02 // TECH STACK',
      title: 'Competencies & Architecture',
      groups: [
        {
          title: 'Generative AI & Local LLMs',
          description: 'RAG pipelines, multi-agent workflows, fine-tuning, and local inference prioritizing data sovereignty.',
          tags: ['PyTorch', 'LangChain', 'Ollama', 'Qwen 3.5', 'RAG', 'FAISS', 'BM25', 'Whisper', 'Pyannote']
        },
        {
          title: 'Computer Vision & Deep Learning',
          description: 'Object detection, image classification, multimodal document inspection, and experimental benchmarking.',
          tags: ['YOLOv8', 'CNNs', 'OpenCV', 'Scikit-learn', 'Pandas', 'PyMuPDF']
        },
        {
          title: 'Software & Data Engineering',
          description: 'Containerized async APIs, distributed queues, relational persistence, and cloud or on-premise deployments.',
          tags: ['Python', 'FastAPI', 'PostgreSQL', 'Redis', 'Celery', 'Docker', 'AWS', 'Linux', 'Git']
        },
        {
          title: 'Web & Frontend Engineering',
          description: 'Lean, accessible, and responsive web interfaces engineered for fast loading.',
          tags: ['HTML5', 'CSS3', 'JavaScript', 'React', 'REST APIs']
        }
      ]
    },
    experience: {
      kicker: '03 // TIMELINE',
      title: 'Experience & Applied Research',
      earlierSummary: 'Earlier roles in software development & data annotation (2019–2023)',
      items: [
        {
          role: 'R&D Data Scientist',
          org: 'di2win',
          period: 'Oct 2025 – Present',
          description: 'Applied Data Science R&D covering industrial Digital Twins modeling and Intelligent Document Processing (IDP) systems, including RAG evaluation, clinical procedure auditing, and document fraud detection with deep learning, fine-tuned SLMs, and hybrid pipelines. Co-author of Di2Win Inspect (INPI).'
        },
        {
          role: 'Volunteer AI Researcher',
          org: 'COPIS / STI — Federal University of Sergipe (UFS)',
          period: 'Jul 2025 – Jun 2026',
          description: 'Lead developer of AtaRI (Intelligent Minutes Writing): containerized on-premise API built on a Pipes and Filters architecture (FastAPI, Docker, Whisper, Pyannote, Ollama/Qwen 3.5) to automate formal minutes across ~500 monthly university meetings.'
        },
        {
          role: 'Software Developer & AI Intern',
          org: 'ChipLabs / Chip&Cia',
          period: 'Jun 2024 – Sep 2025',
          description: 'Python engineering for LLM-based workflows and RAG pipelines. Co-author of AssessorAI (INPI-registered), automating legal document analysis and opinion drafting.'
        },
        {
          role: 'Volunteer Computer Vision Researcher',
          org: 'DCOMP/UFS & FOA/UNESP',
          period: 'Apr 2024 – Apr 2025',
          description: 'Trained and evaluated YOLOv8 object detection models on dental radiographs, yielding HelpU (2nd place at III SimpOdonto/UNESP and finalist at 13th Campus Mobile).'
        }
      ],
      earlier: [
        {
          role: 'Personalized Internet Ads Assessor',
          org: 'TELUS International · Jul 2022 – Aug 2023',
          description: 'Quality evaluation and relevance auditing for recommendation algorithms in English and Portuguese.'
        },
        {
          role: 'Data Annotator',
          org: 'Remotasks · Jan 2022 – Apr 2022',
          description: 'French video annotation and dataset curation in a distributed multilingual team.'
        },
        {
          role: 'Front-End Developer',
          org: 'SofTeam (UFS Junior Enterprise) · Mar 2019 – Sep 2020',
          description: 'Built responsive web interfaces with AngularJS and ReactJS following agile software engineering practices.'
        }
      ]
    },
    projects: {
      kicker: '04 // PORTFOLIO & INTELLECTUAL PROPERTY',
      title: 'Projects & INPI Registrations',
      filters: [
        { id: 'all', label: 'All' },
        { id: 'ai', label: 'AI & LLMs' },
        { id: 'vision', label: 'Computer Vision' },
        { id: 'inpi', label: 'INPI Registered' },
        { id: 'research', label: 'Research' }
      ],
      items: [
        {
          title: 'Di2Win Inspect',
          badge: 'INPI BR512026008404-0 · 2026',
          categories: ['vision', 'inpi', 'ai'],
          description: 'Document fraud detection software developed within R&D at di2win, combining deep learning and multimodal inspection.',
          actions: [
            { type: 'link', label: 'INPI Gazette (PDF)', url: 'https://revistas.inpi.gov.br/pdf/Programa_de_computador2909.pdf' }
          ]
        },
        {
          title: 'AtaRI — Intelligent Minutes Writing',
          badge: 'B.Sc. Thesis 10/10 · UFS 2026',
          categories: ['ai', 'research'],
          description: '100% on-premise pipeline (Whisper + Pyannote + Ollama/Qwen 3.5) in a Pipes & Filters architecture using FastAPI, PostgreSQL, Redis/Celery, and Docker.',
          actions: [
            { type: 'link', label: 'WTICIFES 2026 Paper', url: 'https://repositorio.wticifes.com.br/handle/123456789/1008' }
          ]
        },
        {
          title: 'M.Sc. Research (PROCC/UFS) — Forensics & MAS',
          badge: 'Research · 2026–2028',
          categories: ['ai', 'research'],
          description: 'Investigating cooperative Multi-Agent Systems powered by local SLMs and RAG for legal automation and forensic analysis.',
          actions: []
        },
        {
          title: 'AssessorAI',
          badge: 'INPI BR512025000830-9 · 2025',
          categories: ['ai', 'inpi'],
          description: 'Python system using LangChain, embeddings, and LLMs for legal document analysis and automated legal opinion drafting.',
          actions: [
            { type: 'link', label: 'INPI Gazette (PDF)', url: 'https://revistas.inpi.gov.br/pdf/Programa_de_computador2827.pdf' }
          ]
        },
        {
          title: 'HelpU',
          badge: '13th Campus Mobile Finalist · 2025',
          categories: ['vision', 'research'],
          description: 'CNN/YOLOv8 application supporting radiographic diagnosis in dentistry (DCOMP/UFS & FOA/UNESP collaboration).',
          actions: [
            { type: 'link', label: 'Instituto Claro', url: 'https://www.institutoclaro.org.br/nossas-novidades/conheca-os-projetos-selecionados-para-a-13a-edicao-do-campus-mobile/' }
          ]
        },
        {
          title: 'ReciclaHub',
          badge: 'INPI BR512025002192-5 · 2025',
          categories: ['inpi'],
          description: 'Mobile/API platform connecting recyclers, businesses, and citizens with intelligent waste collection routing.',
          actions: [
            { type: 'link', label: 'INPI Gazette (PDF)', url: 'https://revistas.inpi.gov.br/pdf/Programa_de_computador2838.pdf' }
          ]
        },
        {
          title: 'Facial Topology Recognition',
          badge: 'Computer Vision · Open Source',
          categories: ['vision'],
          description: 'Convolutional Neural Network classifier benchmarked on LFW and Olivetti datasets with tensor preprocessing pipelines.',
          actions: [
            { type: 'link', label: 'GitHub', url: 'https://github.com/charlierf/hands-on-ml-face-recognition' }
          ]
        }
      ]
    },
    publications: {
      kicker: '05 // SCIENTIFIC OUTPUT',
      title: 'Publications & Honors',
      items: [
        {
          meta: 'WTICIFES 2026 · Full Paper',
          title: 'Data sovereignty and on-premise AI: an open-source meeting minutes pipeline at UFS',
          description: 'Presents the on-premise architecture and experimental evaluation of AtaRI using open-source SLMs on university infrastructure.',
          url: 'https://repositorio.wticifes.com.br/handle/123456789/1008',
          linkLabel: 'View Paper'
        },
        {
          meta: 'WTICIFES 2026 · Full Paper',
          title: 'Optimizing grant call management: automated monitoring and extraction with Generative AI',
          description: 'Co-authored paper on automated monitoring and structured extraction of research funding calls using LLMs.',
          url: 'https://repositorio.wticifes.com.br/handle/123456789/1005',
          linkLabel: 'View Paper'
        },
        {
          meta: 'III SimpOdonto FOA/UNESP 2024 · 2nd Place',
          title: 'Deep CNN-based AI system for panoramic dental radiographs',
          description: 'Published abstract in Archives of Health Investigation on detecting relationships between lower posterior teeth and mandibular canal.',
          url: 'https://www.archhealthinvestigation.com.br/ARCHI/article/view/6548/7636',
          linkLabel: 'View Abstract'
        },
        {
          meta: 'Campus Mobile Program · 13th Edition (2025)',
          title: 'National Finalist — Health Track (HelpU Project)',
          description: 'Selected by Instituto Claro / LSI-TEC for AI-assisted dental radiographic diagnostics.',
          url: 'https://www.institutoclaro.org.br/nossas-novidades/conheca-os-projetos-selecionados-para-a-13a-edicao-do-campus-mobile/',
          linkLabel: 'View Selection'
        }
      ]
    },
    education: {
      kicker: '06 // ACADEMIC BACKGROUND',
      title: 'Education, Credentials & Languages',
      academicHeading: 'Academic Degrees',
      certsHeading: 'Selected Credentials',
      langsHeading: 'Languages',
      academic: [
        { period: '2026 – 2028 (in progress)', degree: 'M.Sc. in Computer Science', institution: 'PROCC — Federal University of Sergipe (UFS)' },
        { period: '2019 – 2026 (Graduated Aug 2026)', degree: 'B.Sc. in Computer Science', institution: 'Federal University of Sergipe (UFS) · Thesis 10/10', url: 'https://www.sigaa.ufs.br/sigaa/public/diploma_digital/consulta_publica.jsf', linkLabel: 'Verify MEC Digital Diploma (3.3.0da69b43cfc4)' },
        { period: '2017', degree: 'MBA in Real Estate Law', institution: 'Cândido Mendes University (UCAM)' },
        { period: '2010 – 2015', degree: 'Bachelor of Laws (LL.B.)', institution: 'Tiradentes University (UNIT)' }
      ],
      certs: [
        { title: 'AI Agents Fundamentals — Hugging Face', url: 'https://huggingface.co/datasets/agents-course/certificates/resolve/main/certificates/charlierf/2025-04-09.png', linkLabel: 'Certificate' },
        { title: 'Python Data Analytics Bootcamp (68h) — Digital Innovation One', url: 'https://www.dio.me/certificate/JFVZ9R71/share', linkLabel: 'Certificate' },
        { title: 'AI Immersion 2nd Edition — Alura', url: 'https://cursos.alura.com.br/immersion/certificate/90168542-f154-439f-9cff-95f66a5bde88?lang', linkLabel: 'Certificate' },
        { title: 'Machine Learning with Scikit-Learn Mini-course — UFS', url: null, linkLabel: '' }
      ],
      langs: [
        { name: 'Portuguese', level: 'Native' },
        { name: 'English', level: 'Fluent' },
        { name: 'Spanish', level: 'Advanced' },
        { name: 'French', level: 'Professional' },
        { name: 'German', level: 'Basic' },
        { name: 'Mandarin', level: 'Beginner' }
      ]
    },
    contact: {
      kicker: '07 // CONTACT',
      title: 'Get in Touch',
      lead: 'Open to applied research collaborations, local-first LLM/RAG engineering, and Data Science projects.',
      form: {
        name: 'Name',
        namePh: 'Your name',
        email: 'Email',
        emailPh: 'you@example.com',
        subject: 'Subject',
        subjectPh: 'e.g., Research collaboration or AI engineering',
        message: 'Message',
        messagePh: 'Tell me about your project or inquiry...',
        submit: 'Send Message',
        sending: 'Sending...',
        success: 'Message sent successfully! I will get back to you soon.',
        error: 'Unable to send right now. You can also reach me at dev@charliefonseca.com.br.'
      }
    },
    footer: {
      copy: '© {year} Charlie Fonseca · Computer Science & AI · Aracaju/SE, Brazil'
    }
  }
};
