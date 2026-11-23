import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { APP_CONFIG } from '../../../shared/data/app-config.token';
import { RentalContractService } from './rental-contract.service';

describe('RentalContractService', () => {
  let service: RentalContractService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: APP_CONFIG, useValue: { appName: 'RentAFit', apiBaseUrl: '', s3BucketUrl: '' } },
      ],
    });
    service = TestBed.inject(RentalContractService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('getByCustomer envia page, size e sort na query string', () => {
    service
      .getByCustomer('cust-123', { page: 0, size: 100, sort: 'eventDate,desc' })
      .subscribe((res) => {
        expect(res.totalElements).toBe(0);
      });

    const req = httpMock.expectOne(
      (r) =>
        r.url === '/api/v1/rental/contracts/byCustomer/cust-123' &&
        r.params.get('page') === '0' &&
        r.params.get('size') === '100' &&
        r.params.get('sort') === 'eventDate,desc',
    );
    expect(req.request.method).toBe('GET');
    req.flush({ content: [], totalElements: 0, totalPages: 0, number: 0, size: 100 });
  });

  it('getByItemLegacyId envia parametros de paginacao, sort e statuses', () => {
    service
      .getByItemLegacyId(1024, {
        page: 0,
        size: 50,
        sort: 'eventDate,desc',
        statuses: ['SIGNED', 'CLOSED'],
      })
      .subscribe((res) => {
        expect(res.totalElements).toBe(0);
      });

    const req = httpMock.expectOne(
      (r) =>
        r.url === '/api/v1/rental/contracts/byItemLegacy/1024' &&
        r.params.get('page') === '0' &&
        r.params.get('size') === '50' &&
        r.params.get('sort') === 'eventDate,desc' &&
        r.params.get('statuses') === 'SIGNED,CLOSED',
    );
    expect(req.request.method).toBe('GET');
    req.flush({ content: [], totalElements: 0, totalPages: 0, number: 0, size: 50 });
  });
});
