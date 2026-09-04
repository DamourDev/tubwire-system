/**
 * LandingPage — polished public onboarding funnel for TUBWIRE.
 */

import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import AppHeader from '../../components/layout/AppHeader';

const PROCESS_STEPS = [
  {
    title: 'Report',
    desc: 'Capture community issues with a clear description, precise location, and supporting evidence.',
    icon: 'campaign',
  },
  {
    title: 'Track',
    desc: 'Follow each submission through the pipeline with transparent status updates and notes.',
    icon: 'timeline',
  },
  {
    title: 'Resolve',
    desc: 'Help leaders close the loop quickly so citizens can see visible progress in their neighborhoods.',
    icon: 'task_alt',
  },
];

const FEATURES = [
  {
    title: 'Real-time Tracking',
    desc: 'Get instant updates on the status of your reported issues.',
    icon: 'update',
  },
  {
    title: 'Geo-Location',
    desc: 'Pinpoint exactly where the problem is using our integrated map.',
    icon: 'location_on',
  },
  {
    title: 'Direct Communication',
    desc: 'Communicate directly with local leaders assigned to resolve the issue.',
    icon: 'forum',
  },
  {
    title: 'Community Dashboard',
    desc: 'See what others are reporting and the overall progress in your area.',
    icon: 'dashboard',
  }
];

const FAQ_ITEMS = [
  {
    question: 'Who can use TUBWIRE?',
    answer: 'Citizens can report issues while leaders can review, update, and escalate matters within their administrative area.',
  },
  {
    question: 'What kinds of issues can I submit?',
    answer: 'You can report infrastructure needs, sanitation concerns, road hazards, safety issues, and other community matters.',
  },
  {
    question: 'Can I upload evidence?',
    answer: 'Yes. Photos and short videos can be attached to strengthen the report and support follow-up action.',
  },
  {
    question: 'Is my data secure?',
    answer: 'Absolutely. We use industry-standard encryption to protect your personal information and reports.',
  },
  {
    question: 'How long does resolution take?',
    answer: 'Resolution time varies depending on the complexity of the issue, but our platform ensures leaders are notified immediately for faster response times.',
  }
];

export default function LandingPage() {
  const [openFaq, setOpenFaq] = useState(0);
  const [stats, setStats] = useState({
    total: '10k+',
    solved: '8.5k',
    districtsCovered: '45',
    avgResponseTime: '24h'
  });

  useEffect(() => {
    api.get('/issues/public-stats').then(({ data }) => {
      const d = data?.data ?? data;
      setStats({
        total: d.total?.toLocaleString() ?? '10k+',
        solved: d.solved?.toLocaleString() ?? '8.5k',
        districtsCovered: d.districtsCovered?.toLocaleString() ?? '45',
        avgResponseTime: d.avgResponseTime ?? '24h'
      });
    }).catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-canvas text-on-background flex flex-col font-sans selection:bg-brand-soft selection:text-brand-dark">
      {/* Header */}
      <AppHeader variant="public" />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden pt-20 pb-24 sm:pt-32 sm:pb-32 lg:pb-40">
          <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-brand-soft via-canvas to-canvas opacity-80" />
          <div className="absolute -top-24 -right-24 h-96 w-96 rounded-full bg-brand/10 blur-3xl" />
          <div className="absolute top-1/2 -left-24 h-72 w-72 rounded-full bg-cta/10 blur-3xl" />
          
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 relative z-10 text-center">
            <span className="inline-flex items-center rounded-full border border-brand/20 bg-brand/5 px-4 py-1.5 text-sm font-semibold text-brand backdrop-blur-sm shadow-sm animate-fade-in" style={{ animationDelay: '0.1s' }}>
              <span className="flex h-2 w-2 rounded-full bg-cta mr-2 animate-pulse"></span>
              Empowering communities together
            </span>
            <h1 className="mt-8 text-5xl font-extrabold tracking-tight text-on-background sm:text-6xl lg:text-7xl max-w-4xl mx-auto animate-slide-up-fade" style={{ animationDelay: '0.2s', opacity: 0 }}>
              Accelerate <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand to-emerald-600">Civic Action</span> in Your Neighborhood
            </h1>
            <p className="mt-6 text-lg leading-8 text-on-surface-variant max-w-2xl mx-auto animate-slide-up-fade" style={{ animationDelay: '0.3s', opacity: 0 }}>
              TUBWIRE gives residents a faster, clearer way to report public issues and follow them through to resolution with local leaders.
            </p>
            <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4 animate-slide-up-fade" style={{ animationDelay: '0.4s', opacity: 0 }}>
              <Link to="/register" className="w-full sm:w-auto inline-flex items-center justify-center rounded-xl bg-cta hover:bg-cta-hover px-8 py-3.5 text-base font-bold text-cta-text shadow-lg hover:shadow-xl transition-all hover:-translate-y-1">
                Report an Issue Now
                <span className="material-symbols-outlined ml-2" style={{ fontSize: '20px' }}>arrow_forward</span>
              </Link>
              <a href="#how-it-works" className="w-full sm:w-auto inline-flex items-center justify-center rounded-xl border-2 border-outline-variant bg-surface/50 backdrop-blur-sm px-8 py-3.5 text-base font-bold text-on-surface hover:border-brand hover:text-brand transition-all">
                How it works
              </a>
            </div>
          </div>
        </section>

        {/* Stats Section */}
        <section className="py-12 bg-primary">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center divide-x divide-primary-container">
              <div>
                <p className="text-4xl font-extrabold text-on-primary">{stats.total}</p>
                <p className="mt-2 text-sm font-semibold text-on-primary-container">Issues Reported</p>
              </div>
              <div>
                <p className="text-4xl font-extrabold text-on-primary">{stats.solved}</p>
                <p className="mt-2 text-sm font-semibold text-on-primary-container">Successfully Resolved</p>
              </div>
              <div>
                <p className="text-4xl font-extrabold text-on-primary">{stats.districtsCovered}</p>
                <p className="mt-2 text-sm font-semibold text-on-primary-container">Active Districts</p>
              </div>
              <div>
                <p className="text-4xl font-extrabold text-on-primary">{stats.avgResponseTime}</p>
                <p className="mt-2 text-sm font-semibold text-on-primary-container">Avg. Response Time</p>
              </div>
            </div>
          </div>
        </section>

        {/* How it Works / Workflow */}
        <section id="how-it-works" className="py-24 bg-surface">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-3xl mx-auto mb-16">
              <h2 className="text-3xl font-bold tracking-tight text-on-background sm:text-4xl">From reporting to resolution</h2>
              <p className="mt-4 text-lg text-on-surface-variant">Three simple steps to make your community a better place.</p>
            </div>
            
            <div className="grid gap-8 lg:grid-cols-3 relative">
              <div className="hidden lg:block absolute top-12 left-1/6 right-1/6 h-0.5 bg-gradient-to-r from-brand/10 via-brand/30 to-brand/10 -z-10"></div>
              
              {PROCESS_STEPS.map((step, index) => (
                <div key={step.title} className="group relative rounded-3xl border border-outline-variant bg-card p-8 shadow-sm hover:shadow-xl transition-all duration-300 hover:-translate-y-2">
                  <div className="absolute -top-px -left-px -right-px h-1 rounded-t-3xl bg-gradient-to-r from-transparent via-brand to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-soft text-brand-dark mb-6 shadow-sm group-hover:scale-110 group-hover:bg-brand group-hover:text-white transition-all duration-300">
                    <span className="material-symbols-outlined" style={{ fontSize: '32px' }}>
                      {step.icon}
                    </span>
                  </div>
                  <h3 className="text-xl font-bold text-on-background mb-3 flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-surface-variant text-xs font-bold text-on-surface-variant">{index + 1}</span>
                    {step.title}
                  </h3>
                  <p className="text-base leading-relaxed text-on-surface-variant">{step.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Features Grid */}
        <section className="py-24 bg-canvas relative overflow-hidden">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
             <div className="grid gap-12 lg:grid-cols-2 items-center">
               <div>
                 <h2 className="text-3xl font-bold tracking-tight text-on-background sm:text-4xl mb-6">Built for transparency and speed.</h2>
                 <p className="text-lg text-on-surface-variant mb-8">Our platform provides the tools you need to ensure community issues are not just heard, but resolved effectively.</p>
                 <div className="grid gap-6 sm:grid-cols-2">
                   {FEATURES.map(feature => (
                     <div key={feature.title} className="flex gap-4">
                       <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-surface border border-outline-variant text-brand shadow-sm">
                         <span className="material-symbols-outlined">{feature.icon}</span>
                       </div>
                       <div>
                         <h4 className="font-semibold text-on-background">{feature.title}</h4>
                         <p className="mt-1 text-sm text-on-surface-variant">{feature.desc}</p>
                       </div>
                     </div>
                   ))}
                 </div>
               </div>
               <div className="relative lg:ml-auto w-full max-w-md mx-auto">
                 <div className="absolute -inset-4 bg-gradient-to-r from-brand to-emerald-400 rounded-3xl blur-2xl opacity-20 animate-pulse"></div>
                 <div className="relative rounded-3xl border border-outline-variant bg-card shadow-2xl overflow-hidden flex flex-col">
                    <div className="h-12 bg-surface border-b border-outline-variant flex items-center px-4 gap-2 shrink-0">
                      <div className="w-3 h-3 rounded-full bg-error"></div>
                      <div className="w-3 h-3 rounded-full bg-cta"></div>
                      <div className="w-3 h-3 rounded-full bg-brand"></div>
                      <div className="ml-4 w-32 h-4 bg-surface-variant rounded flex items-center justify-center">
                        <span className="text-[10px] text-on-surface-variant font-mono">tubwire.gov/dash</span>
                      </div>
                    </div>
                    
                    <div className="p-6 flex-1 bg-surface-container-lowest">
                      <div className="flex gap-4 items-center mb-6 border-b border-outline-variant pb-4">
                        <div className="w-12 h-12 bg-brand rounded-full flex items-center justify-center text-on-primary shrink-0">
                          <span className="material-symbols-outlined">water_drop</span>
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-on-background truncate">Broken Water Pipe</div>
                          <div className="text-xs text-on-surface-variant flex items-center gap-1 mt-1">
                            <span className="material-symbols-outlined text-[14px]">location_on</span>
                            Kigali Sector
                          </div>
                        </div>
                        <div className="ml-auto bg-blue-50 text-blue-700 px-3 py-1 rounded-full text-xs font-semibold border border-blue-200 shrink-0">
                          In Progress
                        </div>
                      </div>
                      
                      <div className="space-y-4 mb-6">
                        <div className="h-2 w-full bg-surface-container rounded-full overflow-hidden">
                          <div className="h-full bg-brand w-2/3"></div>
                        </div>
                        <div className="flex justify-between text-xs font-semibold text-on-surface-variant">
                          <span>Reported</span>
                          <span className="text-brand">Assigned</span>
                          <span>Resolved</span>
                        </div>
                      </div>

                      <div className="bg-surface rounded-xl p-4 border border-outline-variant mb-6">
                        <div className="flex gap-3 mb-2">
                          <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-[10px] font-bold">JD</div>
                          <div>
                            <div className="text-xs font-bold text-on-surface">Jean - Sector Leader</div>
                            <div className="text-[10px] text-on-surface-variant">2 hours ago</div>
                          </div>
                        </div>
                        <div className="text-xs text-on-surface bg-white p-2 border border-outline-variant rounded-md ml-9">
                          A maintenance team has been dispatched to repair the main pipe. Expected completion by 4 PM.
                        </div>
                      </div>

                      <svg viewBox="0 0 400 300" className="w-full h-auto rounded-xl border border-outline-variant shadow-sm bg-card">
                        <rect width="400" height="40" fill="#f8f9fa" />
                        <circle cx="20" cy="20" r="6" fill="#ed4b4b" />
                        <circle cx="40" cy="20" r="6" fill="#f4b400" />
                        <circle cx="60" cy="20" r="6" fill="#34a853" />
                        <rect x="100" y="10" width="200" height="20" rx="4" fill="#e9ecef" />
                        <rect x="40" y="80" width="320" height="180" rx="12" fill="white" stroke="#e9ecef" />
                        <circle cx="80" cy="120" r="20" fill="#0f9d58" />
                        <rect x="120" y="110" width="120" height="20" rx="4" fill="#333" />
                        <rect x="120" y="140" width="80" height="10" rx="2" fill="#999" />
                        <rect x="40" y="200" width="320" height="2" fill="#f8f9fa" />
                        <rect x="80" y="230" width="240" height="10" rx="5" fill="#f1f3f4" />
                        <rect x="80" y="230" width="160" height="10" rx="5" fill="#0f9d58" />
                      </svg>
                    </div>
                 </div>
               </div>
             </div>
          </div>
        </section>

        <section className="py-24 bg-surface border-t border-outline-variant">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-3xl mx-auto mb-16">
              <h2 className="text-3xl font-bold tracking-tight text-on-background sm:text-4xl">Voices of the community</h2>
              <p className="mt-4 text-lg text-on-surface-variant">See how TUBWIRE is changing neighborhoods for the better.</p>
            </div>
            
            <div className="grid gap-8 lg:grid-cols-3">
              <div className="bg-card rounded-2xl p-8 border border-outline-variant shadow-sm relative">
                <span className="material-symbols-outlined absolute top-6 right-6 text-brand/20" style={{ fontSize: '48px' }}>format_quote</span>
                <p className="text-on-background font-medium leading-relaxed mb-6">
                  "I reported a dangerous pothole near the school. Within two days, I saw the status change to 'In Progress', and by Friday it was completely fixed."
                </p>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-bold">MK</div>
                  <div>
                    <div className="font-semibold text-sm">Marie K.</div>
                    <div className="text-xs text-on-surface-variant">Citizen</div>
                  </div>
                </div>
              </div>

              <div className="bg-brand rounded-2xl p-8 border border-brand shadow-md relative text-on-primary">
                <span className="material-symbols-outlined absolute top-6 right-6 text-white/10" style={{ fontSize: '48px' }}>format_quote</span>
                <p className="font-medium leading-relaxed mb-6">
                  "As a Sector Leader, this platform gives me unprecedented visibility into what my constituents actually need. We can prioritize resources much more effectively now."
                </p>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-white text-brand flex items-center justify-center font-bold">ER</div>
                  <div>
                    <div className="font-semibold text-sm">Eric R.</div>
                    <div className="text-xs text-white/70">Sector Leader</div>
                  </div>
                </div>
              </div>

              <div className="bg-card rounded-2xl p-8 border border-outline-variant shadow-sm relative">
                <span className="material-symbols-outlined absolute top-6 right-6 text-brand/20" style={{ fontSize: '48px' }}>format_quote</span>
                <p className="text-on-background font-medium leading-relaxed mb-6">
                  "The ability to track my report means I don't have to keep going to the local office to ask for updates. Everything is right there on my phone."
                </p>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center text-amber-700 font-bold">JN</div>
                  <div>
                    <div className="font-semibold text-sm">Joseph N.</div>
                    <div className="text-xs text-on-surface-variant">Citizen</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="py-24 bg-canvas border-t border-outline-variant">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-12">
              <h2 className="text-3xl font-bold tracking-tight text-on-background">Frequently asked questions</h2>
              <p className="mt-4 text-on-surface-variant">Everything you need to know about TUBWIRE.</p>
            </div>
            <div className="space-y-4">
              {FAQ_ITEMS.map((item, index) => {
                const isOpen = openFaq === index;
                return (
                  <div key={item.question} className={`rounded-2xl border transition-colors duration-200 ${isOpen ? 'bg-card border-brand shadow-md' : 'bg-canvas border-outline-variant hover:border-brand/50'}`}>
                    <button
                      type="button"
                      className="flex w-full items-center justify-between px-6 py-5 text-left focus:outline-none rounded-2xl"
                      onClick={() => setOpenFaq(isOpen ? -1 : index)}
                    >
                      <span className={`text-lg font-semibold ${isOpen ? 'text-brand' : 'text-on-background'}`}>{item.question}</span>
                      <span className={`material-symbols-outlined transition-transform duration-300 ${isOpen ? 'text-brand rotate-180' : 'text-on-surface-variant'}`} style={{ fontSize: '24px' }}>
                        expand_more
                      </span>
                    </button>
                    <div className={`overflow-hidden transition-all duration-300 ease-in-out ${isOpen ? 'max-h-48 opacity-100' : 'max-h-0 opacity-0'}`}>
                      <p className="px-6 pb-6 text-base text-on-surface-variant">{item.answer}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="py-24 relative overflow-hidden bg-brand">
          <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAiIGhlaWdodD0iMjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGNpcmNsZSBjeD0iMiIgY3k9IjIiIHI9IjIiIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4wNSIvPjwvc3ZnPg==')] opacity-30"></div>
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 relative z-10 text-center">
            <h2 className="text-3xl font-bold tracking-tight text-on-primary sm:text-4xl">Ready to make a difference?</h2>
            <p className="mt-4 text-lg text-brand-soft/80 mb-8">Join thousands of citizens improving their neighborhoods today.</p>
            <Link to="/register" className="inline-flex items-center justify-center rounded-xl bg-cta hover:bg-cta-hover px-8 py-4 text-lg font-bold text-cta-text shadow-xl hover:shadow-2xl transition-all hover:scale-105">
              Create your free account
            </Link>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-brand-dark text-brand-soft pt-16 pb-8 border-t border-brand/20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-12 mb-12">
            <div className="col-span-1 md:col-span-2">
              <Link to="/" className="flex items-center gap-3 mb-6 inline-flex">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand text-sm font-bold text-on-primary">
                  TW
                </span>
                <span className="text-xl font-bold tracking-tight text-white">TUBWIRE</span>
              </Link>
              <p className="text-brand-soft/70 max-w-md text-sm leading-relaxed">
                TUBWIRE is the leading civic action platform connecting citizens with local leaders to resolve community issues rapidly and transparently.
              </p>
            </div>
            <div>
              <h4 className="text-white font-semibold mb-4">Platform</h4>
              <ul className="space-y-3 text-sm">
                <li><Link to="/register" className="text-brand-soft/70 hover:text-white transition-colors">Report an Issue</Link></li>
                <li><a href="#how-it-works" className="text-brand-soft/70 hover:text-white transition-colors">How it works</a></li>
                <li><Link to="/login" className="text-brand-soft/70 hover:text-white transition-colors">Sign in</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="text-white font-semibold mb-4">Legal</h4>
              <ul className="space-y-3 text-sm">
                <li><a href="#" className="text-brand-soft/70 hover:text-white transition-colors">Privacy Policy</a></li>
                <li><a href="#" className="text-brand-soft/70 hover:text-white transition-colors">Terms of Service</a></li>
                <li><a href="#" className="text-brand-soft/70 hover:text-white transition-colors">Cookie Policy</a></li>
              </ul>
            </div>
          </div>
          <div className="border-t border-brand/20 pt-8 flex flex-col md:flex-row justify-between items-center gap-4">
            <p className="text-sm text-brand-soft/50">© {new Date().getFullYear()} TUBWIRE. All rights reserved.</p>
            <div className="flex gap-4">
              <a href="#" className="text-brand-soft/50 hover:text-white transition-colors">
                <span className="sr-only">Twitter</span>
                <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path d="M8.29 20.251c7.547 0 11.675-6.253 11.675-11.675 0-.178 0-.355-.012-.53A8.348 8.348 0 0022 5.92a8.19 8.19 0 01-2.357.646 4.118 4.118 0 001.804-2.27 8.224 8.224 0 01-2.605.996 4.107 4.107 0 00-6.993 3.743 11.65 11.65 0 01-8.457-4.287 4.106 4.106 0 001.27 5.477A4.072 4.072 0 012.8 9.713v.052a4.105 4.105 0 003.292 4.022 4.095 4.095 0 01-1.853.07 4.108 4.108 0 003.834 2.85A8.233 8.233 0 012 18.407a11.616 11.616 0 006.29 1.84" /></svg>
              </a>
              <a href="#" className="text-brand-soft/50 hover:text-white transition-colors">
                <span className="sr-only">GitHub</span>
                <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path fillRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" clipRule="evenodd" /></svg>
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
