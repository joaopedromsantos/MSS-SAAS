import Image from 'next/image';

export default function DashboardPage() {
  return (
    <div className="flex-1 flex flex-col items-center justify-center px-4">
      <div className="flex flex-col items-center max-w-2xl text-center">
        {/* Logo */}
        <div className="relative w-64 h-24 mb-8">
          <Image
            src="/images/logo-hero.png"
            alt="Marcelo Silk Screen Logo"
            fill
            className="object-contain"
            priority
          />
        </div>
        <h1 className="text-4xl md:text-5xl font-bold">
          Bem-vindo ao Dashboard
        </h1>
        <p className="text-lg text-foreground/60 md:text-xl mt-4">
          Aqui você pode gerenciar seus pedidos, clientes e configurações.
        </p>
      </div>
    </div>
  );
}
