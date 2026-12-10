import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { of, EMPTY, throwError, BehaviorSubject } from 'rxjs';
import { vi } from 'vitest';
import { RegistrationComponent } from './registration.component';
import { CustomerService } from '../../service/customer.service';
import { AddressService } from '../../service/address.service';
import { ActivatedRoute, Router } from '@angular/router';
import { ICustomer } from '../../data/Customer.interface';
import { SessionFormStorageService } from '../../../../shared/services/session-form-storage.service';
import { TabService } from '../../../../shared/services/tab.service';
import { APP_CONFIG } from '../../../../shared/data/app-config.token';
import { RentalContractService } from '../../../rental/service/rental-contract.service';

describe('RegistrationComponent', () => {
  let customerService: {
    saveCustomer: ReturnType<typeof vi.fn>;
    getCustomerById: ReturnType<typeof vi.fn>;
    getCustomerByLegacyId: ReturnType<typeof vi.fn>;
    getCustomerByDocument: ReturnType<typeof vi.fn>;
  };
  let rentalContractService: { getByCustomer: ReturnType<typeof vi.fn> };
  let addressService: { searchByZipCode: ReturnType<typeof vi.fn> };
  let router: { navigate: ReturnType<typeof vi.fn> };
  let tabServiceMock: {
    closeActiveIf: ReturnType<typeof vi.fn>;
    getTabId: ReturnType<typeof vi.fn>;
    updateTitle: ReturnType<typeof vi.fn>;
    open: ReturnType<typeof vi.fn>;
  };
  let queryParams$: BehaviorSubject<Record<string, string>>;
  let draftStorage: Record<string, unknown>;

  const buildValidForm = (component: RegistrationComponent) => {
    component.form.patchValue({
      name: 'João da Silva',
      document: '71428793860',
      email: 'joao@silva.com',
      number: '100',
      address: {
        street: 'Rua ABC',
        neighborhood: 'Centro',
        city: 'São Paulo',
        state: 'SP',
        zipCode: '01000-000'
      }
    });
    component.getPhoneControl(0).setValue('(11) 99999-9999');
  };

  const buildSavedCustomer = (overrides: Partial<ICustomer> = {}): ICustomer => ({
    id: 'c-1',
    legacyId: '10',
    name: 'João da Silva',
    document: '71428793860',
    email: 'joao@silva.com',
    isAuthenticated: false,
    notes: '',
    complement: '',
    number: '100',
    phones: [],
    address: {
      zipCode: '01000-000',
      street: 'Rua ABC',
      neighborhood: 'Centro',
      city: 'São Paulo',
      state: 'SP'
    },
    ...overrides
  });

  beforeEach(async () => {
    Element.prototype.scrollIntoView = () => {};
    customerService = {
      saveCustomer: vi.fn(),
      getCustomerById: vi.fn(),
      getCustomerByLegacyId: vi.fn(),
      getCustomerByDocument: vi.fn()
    };
    addressService = { searchByZipCode: vi.fn().mockReturnValue(EMPTY) };
    rentalContractService = {
      getByCustomer: vi.fn().mockReturnValue(
        of({ content: [], totalElements: 0, totalPages: 0, number: 0, size: 100 }),
      ),
    };
    router = { navigate: vi.fn() };
    tabServiceMock = {
      closeActiveIf: vi.fn(),
      getTabId: vi.fn((path, draftId) => `${path}::${draftId}`),
      updateTitle: vi.fn(),
      open: vi.fn(),
    };
    queryParams$ = new BehaviorSubject<Record<string, string>>({});
    draftStorage = {};

    await TestBed.configureTestingModule({
      imports: [RegistrationComponent],
      providers: [
        { provide: CustomerService, useValue: customerService },
        { provide: AddressService, useValue: addressService },
        { provide: RentalContractService, useValue: rentalContractService },
        { provide: Router, useValue: router },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParams: {} }, queryParams: queryParams$.asObservable() } },
        { provide: SessionFormStorageService, useValue: { saveDraft: vi.fn((formType, draftId, data) => { draftStorage[draftId] = data; }), loadDraft: vi.fn((formType, draftId) => draftStorage[draftId] ?? null), clearDraft: vi.fn(), listDraftIds: vi.fn().mockReturnValue([]), clearAllDraftsOfType: vi.fn() } },
        { provide: TabService, useValue: tabServiceMock },
        { provide: APP_CONFIG, useValue: { appName: 'RentAFit Test', apiBaseUrl: '', s3BucketUrl: '' } }
      ]
    }).compileComponents();
  });

  //  Criação do componente 

  it('cria o componente', () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    fixture.detectChanges();
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('inicializa o formulário com um controle de telefone vazio', () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.phonesArray.length).toBe(1);
    expect(component.phonesArray.at(0).value).toBe('');
  });

  //  Helpers de formulário 

  it('retorna NONE para controles não tocados', () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.getControlStatus('name')).toBe('NONE');
    expect(component.getControlError('name')).toBeNull();
  });

  it('retorna INVALID e mensagem de erro quando o controle é inválido e tocado', () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    const nameControl = component.form.get('name');
    nameControl?.markAsTouched();
    nameControl?.markAsDirty();

    expect(component.getControlStatus('name')).toBe('INVALID');
    expect(component.getControlError('name')).toMatch(/Campo/);
  });

  it('retorna VALID quando o controle é válido e tocado', () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    const nameControl = component.form.get('name');
    nameControl?.setValue('Maria Oliveira');
    nameControl?.markAsTouched();
    nameControl?.markAsDirty();

    expect(component.getControlStatus('name')).toBe('VALID');
  });

  it('retorna erro de formato inválido para documento com tamanho incorreto', () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    const docControl = component.form.get('document');
    docControl?.setValue('123');
    docControl?.markAsTouched();
    docControl?.markAsDirty();

    expect(component.getControlError('document')).toBeTruthy();
  });

  it('retorna status e erro de controle dentro de grupo aninhado', () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    const streetControl = component.form.get('address.street');
    streetControl?.markAsTouched();
    streetControl?.markAsDirty();

    expect(component.getControlStatus('street', 'address')).toBe('INVALID');
    expect(component.getControlError('street', 'address')).toMatch(/Campo/);
  });

  //  Controles de telefone 

  it('adiciona novo controle de telefone', () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.canAddPhone()).toBe(true);
    component.addPhone();
    expect(component.phonesArray.length).toBe(2);
  });

  it('remove controle de telefone quando há mais de um', () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.addPhone();
    expect(component.phonesArray.length).toBe(2);

    component.removePhone(0);
    expect(component.phonesArray.length).toBe(1);
  });

  it('não remove o último controle de telefone', () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.canRemovePhone()).toBe(false);
    component.removePhone(0);
    expect(component.phonesArray.length).toBe(1);
  });

  it('não adiciona telefone além do limite máximo de 5', () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    for (let i = 0; i < 5; i++) component.addPhone();
    expect(component.phonesArray.length).toBe(5);
    expect(component.canAddPhone()).toBe(false);

    component.addPhone();
    expect(component.phonesArray.length).toBe(5);
  });

  it('retorna erro de telefone em formato inválido', () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    const phoneControl = component.getPhoneControl(0);
    phoneControl.setValue('123');
    phoneControl.markAsTouched();
    phoneControl.markAsDirty();

    expect(component.getPhoneStatus(0)).toBe('INVALID');
    expect(component.getPhoneError(0)).toContain('formato');
  });

  it('BUG-03/09/13: bloqueia telefone em branco, nome só com espaços, HTML no nome e normaliza UF no save', () => {
    const saved = buildSavedCustomer();
    customerService.saveCustomer.mockReturnValue(of(saved));

    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    buildValidForm(component);
    component.getPhoneControl(0).setValue('');
    expect(component.form.invalid).toBe(true);

    component.getPhoneControl(0).setValue('(11) 99999-9999');
    component.form.patchValue({ name: '   ' });
    expect(component.form.get('name')?.invalid).toBe(true);

    component.form.patchValue({ name: '<script>alert(1)</script>' });
    expect(component.form.get('name')?.invalid).toBe(true);

    component.form.patchValue({ name: '  Maria Silva  ', address: { ...component.form.getRawValue().address, state: 'sp' } });
    expect(component.form.valid).toBe(true);
    component.save();

    expect(customerService.saveCustomer).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Maria Silva',
        phones: ['(11) 99999-9999'],
        address: expect.objectContaining({ state: 'SP' }),
      })
    );
  });

  //  Busca por código legado 

  it('não realiza busca quando a tecla pressionada não é Enter', () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    const event = { key: 'Tab' } as KeyboardEvent;
    component.findByLegacyId(event, '1001');
    expect(customerService.getCustomerByLegacyId).not.toHaveBeenCalled();
  });

  it('busca cliente por código legado ao pressionar Enter', () => {
    const customer = buildSavedCustomer();
    customerService.getCustomerByLegacyId.mockReturnValue(of(customer));

    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    const event = { key: 'Enter' } as KeyboardEvent;
    component.findByLegacyId(event, '10');

    expect(customerService.getCustomerByLegacyId).toHaveBeenCalledWith(10);
    expect(component.isReadOnly()).toBe(true);
    expect(component.form.disabled).toBe(true);
  });

  it('exibe erro ao não encontrar cliente por código legado', () => {
    customerService.getCustomerByLegacyId.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 404 }))
    );

    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    const event = { key: 'Enter' } as KeyboardEvent;
    component.findByLegacyId(event, '9999');

    expect(component.errorMessage()).not.toBeNull();
  });

  //  Save 

  it('não chama o serviço quando o formulário é inválido', () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => {});
    component.save();

    expect(customerService.saveCustomer).not.toHaveBeenCalled();
  });

  it('salva e bloqueia o formulário quando válido', () => {
    const saved = buildSavedCustomer();
    customerService.saveCustomer.mockReturnValue(of(saved));

    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    buildValidForm(component);
    component.save();

    expect(customerService.saveCustomer).toHaveBeenCalled();
    expect(component.isReadOnly()).toBe(true);
    expect(component.form.disabled).toBe(true);
  });

  it('e-mail é opcional no balcão: salva sem e-mail enviando null', () => {
    customerService.saveCustomer.mockReturnValue(of(buildSavedCustomer({ email: null })));

    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    buildValidForm(component);
    component.form.patchValue({ email: '' });
    expect(component.form.get('email')?.valid).toBe(true);

    component.save();

    expect(customerService.saveCustomer).toHaveBeenCalledWith(expect.objectContaining({ email: null }));
  });

  it('e-mail informado com formato inválido continua bloqueando o salvamento', () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    buildValidForm(component);
    component.form.patchValue({ email: 'nao-e-email' });
    component.save();

    expect(customerService.saveCustomer).not.toHaveBeenCalled();
  });

  it('exibe mensagem de sucesso e carrega cliente salvo após criar', () => {
    const saved = buildSavedCustomer();
    customerService.saveCustomer.mockReturnValue(of(saved));

    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    buildValidForm(component);
    component.save();

    expect(component.successMessage()).toBe('Cliente salvo com sucesso!');
    expect(component.form.getRawValue().legacyId).toBe(saved.legacyId);
  });

  it('armazena erros de validação de respostas 400', () => {
    const error = new HttpErrorResponse({
      status: 400,
      error: { errors: [{ message: 'CPF já cadastrado' }] }
    });
    customerService.saveCustomer.mockReturnValue(throwError(() => error));

    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    buildValidForm(component);
    component.save();

    expect(component.errorMessage()).toEqual(['CPF já cadastrado']);
  });

  it('armazena mensagem genérica em erros não-400', () => {
    customerService.saveCustomer.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 500 }))
    );

    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    buildValidForm(component);
    component.save();

    expect(component.errorMessage()).not.toBeNull();
  });

  //  Scroll para o primeiro campo inválido 

  it('marca todos os controles como touched ao salvar com formulário inválido', () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => {});
    component.save();

    // Controles diretos do formulário devem estar touched
    Object.values(component.form.controls).forEach(ctrl => {
      expect(ctrl.touched).toBe(true);
    });
  });

  it('marca controles aninhados de endereço como touched ao salvar inválido', () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => {});
    component.save();

    const addressGroup = component.form.get('address');
    Object.values((addressGroup as any).controls).forEach((ctrl: any) => {
      expect(ctrl.touched).toBe(true);
    });
  });

  it('rola e foca o primeiro campo inválido ao salvar formulário inválido', () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    const scrollSpy = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => {});
    const focusSpy = vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(() => {});

    component.save();

    expect(scrollSpy).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' });
    expect(focusSpy).toHaveBeenCalled();
    expect(customerService.saveCustomer).not.toHaveBeenCalled();
  });

  it('não rola quando o formulário é válido', () => {
    const saved = buildSavedCustomer();
    customerService.saveCustomer.mockReturnValue(of(saved));

    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    buildValidForm(component);
    fixture.detectChanges();

    const scrollSpy = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => {});
    component.save();

    expect(scrollSpy).not.toHaveBeenCalled();
    expect(customerService.saveCustomer).toHaveBeenCalled();
  });

  //  Clear / enable editing / close 

  it('limpa e reseta o formulário', () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.form.disable();
    component.isReadOnly.set(true);

    component.clear();

    expect(component.isReadOnly()).toBe(false);
    expect(component.form.enabled).toBe(true);
    expect(component.phonesArray.length).toBe(1);
  });

  it('habilita edição mantendo campos de sistema desabilitados', () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.enableEditing();

    expect(component.isReadOnly()).toBe(false);
    expect(component.form.get('id')?.disabled).toBe(true);
    expect(component.form.get('legacyId')?.disabled).toBe(true);
    expect(component.form.get('isAuthenticated')?.disabled).toBe(true);
    expect(component.form.get('name')?.enabled).toBe(true);
  });

  it('navega para home ao fechar', () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.close();

    expect(router.navigate).toHaveBeenCalledWith(['/']);
  });

  it('limpa a mensagem de erro', () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.errorMessage.set('Erro qualquer');
    component.clearError();

    expect(component.errorMessage()).toBeNull();
  });

  //  ngOnInit com query params 

  it('carrega cliente por legacyId quando queryParam legacyId está presente', async () => {
    const customer = buildSavedCustomer();
    customerService.getCustomerByLegacyId.mockReturnValue(of(customer));

    await TestBed.overrideProvider(ActivatedRoute, {
      useValue: { snapshot: { queryParams: { legacyId: '42' } }, queryParams: of({ legacyId: '42' }) }
    }).compileComponents();

    const fixture = TestBed.createComponent(RegistrationComponent);
    fixture.detectChanges();

    expect(customerService.getCustomerByLegacyId).toHaveBeenCalledWith(42);
    expect(fixture.componentInstance.isReadOnly()).toBe(true);
  });

  it('exibe erro quando legacyId da query param não encontra cliente', async () => {
    customerService.getCustomerByLegacyId.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 404 }))
    );

    await TestBed.overrideProvider(ActivatedRoute, {
      useValue: { snapshot: { queryParams: { legacyId: '99' } }, queryParams: of({ legacyId: '99' }) }
    }).compileComponents();

    const fixture = TestBed.createComponent(RegistrationComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.errorMessage()).not.toBeNull();
  });

  it('carrega cliente por id quando queryParam id está presente', async () => {
    const customer = buildSavedCustomer();
    customerService.getCustomerById.mockReturnValue(of(customer));

    await TestBed.overrideProvider(ActivatedRoute, {
      useValue: { snapshot: { queryParams: { id: 'c-uuid-1' } }, queryParams: of({ id: 'c-uuid-1' }) }
    }).compileComponents();

    const fixture = TestBed.createComponent(RegistrationComponent);
    fixture.detectChanges();

    expect(customerService.getCustomerById).toHaveBeenCalledWith('c-uuid-1');
    expect(fixture.componentInstance.isReadOnly()).toBe(true);
  });

  it('exibe erro quando id da query param não encontra cliente', async () => {
    customerService.getCustomerById.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 404 }))
    );

    await TestBed.overrideProvider(ActivatedRoute, {
      useValue: { snapshot: { queryParams: { id: 'c-invalido' } }, queryParams: of({ id: 'c-invalido' }) }
    }).compileComponents();

    const fixture = TestBed.createComponent(RegistrationComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.errorMessage()).not.toBeNull();
  });

  //  findByDocument 

  it('não realiza busca por documento quando tecla não é Enter', () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    const event = { key: 'Tab' } as KeyboardEvent;
    component.findByDocument(event, '71428793860');
    expect(customerService.getCustomerByDocument).not.toHaveBeenCalled();
  });

  it('busca cliente por documento ao pressionar Enter', () => {
    const customer = buildSavedCustomer();
    customerService.getCustomerByDocument.mockReturnValue(of(customer));

    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.findByDocument({ key: 'Enter' } as KeyboardEvent, '71428793860');

    expect(customerService.getCustomerByDocument).toHaveBeenCalledWith('71428793860');
    expect(component.isReadOnly()).toBe(true);
  });

  it('exibe erro quando documento não encontra cliente', () => {
    customerService.getCustomerByDocument.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 404 }))
    );

    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.findByDocument({ key: 'Enter' } as KeyboardEvent, '00000000000');

    expect(component.errorMessage()).not.toBeNull();
  });

  //  findAddressByZipCode 

  it('não busca CEP quando tecla não é Enter', () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.findAddressByZipCode({ key: 'Tab' } as KeyboardEvent, '01310-100');
    expect(addressService.searchByZipCode).not.toHaveBeenCalled();
  });

  it('não busca CEP quando string está vazia', () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.findAddressByZipCode({ key: 'Enter' } as KeyboardEvent, '');
    expect(addressService.searchByZipCode).not.toHaveBeenCalled();
  });

  it('busca CEP e preenche formulário de endereço ao pressionar Enter', () => {
    const address = {
      zipCode: '01310-100',
      street: 'Av. Paulista',
      neighborhood: 'Bela Vista',
      city: 'São Paulo',
      state: 'SP'
    };
    addressService.searchByZipCode.mockReturnValue(of(address));

    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.findAddressByZipCode({ key: 'Enter' } as KeyboardEvent, '01310-100');

    expect(addressService.searchByZipCode).toHaveBeenCalledWith('01310-100');
    expect(component.form.get('address.street')?.value).toBe('Av. Paulista');
    expect(component.form.get('address.city')?.value).toBe('São Paulo');
  });

  it('exibe erro quando busca por CEP falha', () => {
    addressService.searchByZipCode.mockReturnValue(
      throwError(() => new Error('CEP não encontrado'))
    );

    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.findAddressByZipCode({ key: 'Enter' } as KeyboardEvent, '99999-999');

    expect(component.errorMessage()).not.toBeNull();
  });

  //  getPhoneError — fallback 

  it('retorna mensagem genérica de telefone inválido quando erro não é invalidPhone', () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    const phoneControl = component.getPhoneControl(0);
    phoneControl.setErrors({ required: true });
    phoneControl.markAsTouched();
    phoneControl.markAsDirty();

    expect(component.getPhoneError(0)).toBe('Telefone inválido');
  });

  //  DOM 

  it('exibe o modal de erro quando há mensagem de erro', () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.errorMessage.set('Erro');
    fixture.detectChanges();

    const modal = fixture.nativeElement.querySelector('rentafit-modal');
    expect(modal).not.toBeNull();
  });

  //  cpfCnpjValidator — regression for BUG-2026-05-10-8

  it('rejeita CPF com todos os dígitos iguais', () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.form.patchValue({ document: '11111111111' });
    component.form.get('document')?.markAsTouched();
    expect(component.form.get('document')?.invalid).toBe(true);
    expect(component.getControlError('document')).toBe('CPF/CNPJ inválido');
  });

  it('rejeita CPF com dígito verificador errado', () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.form.patchValue({ document: '12345678901' });
    component.form.get('document')?.markAsTouched();
    expect(component.form.get('document')?.invalid).toBe(true);
  });

  it('aceita CPF válido com máscara', () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.form.patchValue({ document: '714.287.938-60' });
    expect(component.form.get('document')?.valid).toBe(true);
  });

  it('rejeita CNPJ com todos os dígitos iguais', () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.form.patchValue({ document: '11111111111111' });
    component.form.get('document')?.markAsTouched();
    expect(component.form.get('document')?.invalid).toBe(true);
  });

  it('aceita CNPJ válido', () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.form.patchValue({ document: '11222333000181' });
    expect(component.form.get('document')?.valid).toBe(true);
  });

  //  tab persistence & dynamic titles

  it('atualiza título da aba com primeiro e último nome do cliente', () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    (component as any).updateTabTitle('João Carlos Mendonça');

    expect(tabServiceMock.updateTitle).toHaveBeenCalledWith(
      expect.stringContaining('/customer/registration'),
      'João Mendonça'
    );
  });

  it('mantém título com nome único quando há apenas uma palavra', () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    (component as any).updateTabTitle('Madonna');

    expect(tabServiceMock.updateTitle).toHaveBeenCalledWith(
      expect.stringContaining('/customer/registration'),
      'Madonna'
    );
  });

  it('mantém título genérico quando o nome está vazio', () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    (component as any).updateTabTitle('');

    expect(tabServiceMock.updateTitle).toHaveBeenCalledWith(
      expect.stringContaining('/customer/registration'),
      'Cadastro de Cliente'
    );
  });

  it('restaura rascunho correto ao trocar de draftId', () => {
    const draftA = 'draft-a';
    const draftB = 'draft-b';
    draftStorage[draftA] = { name: 'João Silva', document: '', email: '', address: {}, phones: [], number: '', complement: '', notes: '' };
    draftStorage[draftB] = { name: 'Maria Souza', document: '', email: '', address: {}, phones: [], number: '', complement: '', notes: '' };

    queryParams$.next({ draftId: draftA });
    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.form.getRawValue().name).toBe('João Silva');

    queryParams$.next({ draftId: draftB });
    fixture.detectChanges();

    expect(component.form.getRawValue().name).toBe('Maria Souza');
  });

  it('atualiza título da aba ao trocar de draftId', () => {
    const draftA = 'draft-a';
    draftStorage[draftA] = { name: 'João Carlos Mendonça', document: '', email: '', address: {}, phones: [], number: '', complement: '', notes: '' };

    queryParams$.next({ draftId: draftA });
    const fixture = TestBed.createComponent(RegistrationComponent);
    fixture.detectChanges();

    expect(tabServiceMock.updateTitle).toHaveBeenCalledWith(
      expect.stringContaining('/customer/registration'),
      'João Mendonça'
    );
  });

  //  histórico de contratos do cliente

  it('exibe seção de histórico recolhida quando cliente está carregado e busca ao expandir', () => {
    const saved = buildSavedCustomer({ id: 'cust-42' });
    customerService.getCustomerByLegacyId.mockReturnValue(of(saved));
    rentalContractService.getByCustomer.mockReturnValue(
      of({
        content: [
          {
            id: 'ctr-1',
            legacyId: '260501-1',
            contractType: 0,
            status: 'SIGNED',
            statusDescription: 'Assinado',
            customerId: 'cust-42',
            customerName: 'João da Silva',
            eventDate: '2026-06-10',
            pickupDate: '2026-06-08',
            returnDate: '2026-06-12',
            returned: false,
            totalValue: 500,
            paidValue: 250,
            createdAt: '2026-05-01T10:00:00Z',
          },
        ],
        totalElements: 1,
        totalPages: 1,
        number: 0,
        size: 100,
      }),
    );

    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('rentafit-contract-history-section')).toBeNull();

    component.findByLegacyId({ key: 'Enter' } as KeyboardEvent, '10');
    fixture.detectChanges();

    const section: HTMLElement | null = fixture.nativeElement.querySelector(
      'rentafit-contract-history-section',
    );
    expect(section).not.toBeNull();
    expect(section?.querySelector('#contract-history-panel')).toBeNull();
    expect(rentalContractService.getByCustomer).not.toHaveBeenCalled();

    const toggleBtn = section?.querySelector<HTMLButtonElement>('.history-toggle');
    toggleBtn?.click();
    fixture.detectChanges();

    expect(rentalContractService.getByCustomer).toHaveBeenCalledWith('cust-42', {
      page: 0,
      size: 100,
      sort: 'eventDate,desc',
    });
    expect(component.contractHistory()).toHaveLength(1);
    expect(section?.querySelector('#contract-history-panel')).not.toBeNull();
  });

  it('limpa seção de histórico ao limpar o formulário', () => {
    const saved = buildSavedCustomer({ id: 'cust-42' });
    customerService.getCustomerByLegacyId.mockReturnValue(of(saved));

    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.findByLegacyId({ key: 'Enter' } as KeyboardEvent, '10');
    fixture.detectChanges();
    expect(component.loadedCustomerId()).toBe('cust-42');

    component.clear();
    fixture.detectChanges();
    expect(component.loadedCustomerId()).toBeNull();
    expect(fixture.nativeElement.querySelector('rentafit-contract-history-section')).toBeNull();
  });

  it('carrega proxima pagina de historico do cliente quando totalPages > 1', () => {
    const saved = buildSavedCustomer({ id: 'cust-6' });
    customerService.getCustomerByLegacyId.mockReturnValue(of(saved));
    rentalContractService.getByCustomer
      .mockReturnValueOnce(
        of({
          content: [{ id: 'ctr-1', status: 'CLOSED', statusDescription: 'Concluído', eventDate: '2026-07-18', pickupDate: '2026-07-18', returnDate: '2026-07-18', contractType: 0, customerId: 'cust-6', customerName: 'Cliente 6', returned: true, totalValue: 180, paidValue: 180, createdAt: '2026-07-01T00:00:00Z' }],
          totalElements: 193,
          totalPages: 2,
          number: 0,
          size: 100,
        }),
      )
      .mockReturnValueOnce(
        of({
          content: [{ id: 'ctr-2', status: 'CLOSED', statusDescription: 'Concluído', eventDate: '2025-01-10', pickupDate: '2025-01-08', returnDate: '2025-01-12', contractType: 0, customerId: 'cust-6', customerName: 'Cliente 6', returned: true, totalValue: 150, paidValue: 150, createdAt: '2025-01-01T00:00:00Z' }],
          totalElements: 193,
          totalPages: 2,
          number: 1,
          size: 100,
        }),
      );

    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.findByLegacyId({ key: 'Enter' } as KeyboardEvent, '6');
    component.loadContractHistory();
    expect(component.hasMoreHistory()).toBe(true);
    expect(component.historyTotalElements()).toBe(193);

    component.loadMoreContractHistory();
    expect(rentalContractService.getByCustomer).toHaveBeenLastCalledWith('cust-6', {
      page: 1,
      size: 100,
      sort: 'eventDate,desc',
    });
    expect(component.contractHistory()).toHaveLength(2);
    expect(component.hasMoreHistory()).toBe(false);
  });

  it('preserva modo somente-leitura ao restaurar aba de cliente carregado', () => {
    const saved = buildSavedCustomer({ id: 'cust-4074', legacyId: '4074' });
    customerService.getCustomerByLegacyId.mockReturnValue(of(saved));

    queryParams$.next({ draftId: 'tab-cust-4074' });
    const fixture = TestBed.createComponent(RegistrationComponent);
    fixture.detectChanges();
    fixture.componentInstance.findByLegacyId({ key: 'Enter' } as KeyboardEvent, '4074');
    fixture.destroy();

    const restoredFixture = TestBed.createComponent(RegistrationComponent);
    restoredFixture.detectChanges();

    expect(restoredFixture.componentInstance.isReadOnly()).toBe(true);
    expect(restoredFixture.componentInstance.form.disabled).toBe(true);
    expect(restoredFixture.componentInstance.loadedCustomerId()).toBe('cust-4074');
  });
});
